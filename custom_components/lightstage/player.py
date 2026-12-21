"""The player: frames to lights, through Home Assistant's own light actions.

This is the generic back-end. It works with every light Home Assistant has
and assumes the worst about the network behind them: commands are paced to a
budget, a bulb that did not answer is asked again, and a frame that is late
is skipped and never queued.

Manners, which are the point of it:

- Nothing here runs unless `async_play`, `async_show` or `async_blink` is
  called. Checking a scene never reaches this module.
- Starting records what the lights were. Stopping puts them back unless told
  to hold.
- If someone switches off a light the scene has on, the scene stops and
  nothing is turned back on.
- Lights the scene does not set are never touched.
- Adaptive Lighting, if present, is asked to leave the scene's lights alone
  and is given them back afterwards.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
from dataclasses import dataclass, field
from typing import Any

from homeassistant.components.light import (
    ATTR_BRIGHTNESS,
    ATTR_COLOR_MODE,
    ATTR_COLOR_TEMP_KELVIN,
    ATTR_HS_COLOR,
    ATTR_TRANSITION,
    ColorMode,
)
from homeassistant.components.light import DOMAIN as LIGHT_DOMAIN
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    ATTR_ENTITY_ID,
    SERVICE_TURN_OFF,
    SERVICE_TURN_ON,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
)
from homeassistant.core import (
    CALLBACK_TYPE,
    Context,
    Event,
    EventStateChangedData,
    HomeAssistant,
    State,
    callback,
)
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event

from .compiler import Call, Compiled, Paint
from .const import SIGNAL_CHANGED

_LOGGER = logging.getLogger(__name__)

ADAPTIVE_LIGHTING = "adaptive_lighting"
_AL_SUB_SWITCHES = ("_sleep_mode", "_adapt_color", "_adapt_brightness")


@dataclass
class Timing:
    """The waits the player uses. Real bulbs need them; tests shorten them."""

    settle: float = 2.0  # after the first frame, before it is painted again
    retry_pause: float = 1.0  # before asking a silent bulb again
    retries: int = 2  # times a command is repeated when it fails
    off_grace: float = 5.0  # after we turn a light off, ignore it reporting off
    first_fade: float = 1.0  # the first frame fades faster than `fade`


@dataclass
class _Session:
    name: str
    context: Context
    entities: list[str]
    snapshot: dict[str, State] = field(default_factory=dict)
    frame: dict[str, Paint] = field(default_factory=dict)
    held: dict[str, list[str]] = field(default_factory=dict)
    task: asyncio.Task[None] | None = None
    unsub: CALLBACK_TYPE | None = None
    timer: asyncio.TimerHandle | None = None
    step: int = 0
    skipped: int = 0
    commanded_off: dict[str, float] = field(default_factory=dict)


class Player:
    """Plays one scene at a time on the home's lights."""

    def __init__(
        self,
        hass: HomeAssistant,
        entry: ConfigEntry,
        commands_per_second: float,
        timing: Timing | None = None,
    ) -> None:
        self.hass = hass
        self._entry = entry
        self.commands_per_second = commands_per_second
        self.timing = timing or Timing()
        self._session: _Session | None = None
        self._last_sent: dict[str, float] = {}
        self.last_stop: str | None = None
        # The last pattern played for a camera, for reading its video.
        self.last_pattern: Any = None

    # ---- What is going on --------------------------------------------------

    @property
    def playing(self) -> bool:
        """Whether a scene, or an identification, has the lights."""
        return self._session is not None

    @callback
    def _changed(self) -> None:
        """Tell whoever is watching, such as the panel, to ask for the status."""
        async_dispatcher_send(self.hass, SIGNAL_CHANGED, "player")

    def status(self) -> dict[str, Any]:
        """What is playing, for people and agents."""
        session = self._session
        if session is None:
            return {"playing": None, "last_stop": self.last_stop}
        return {
            "playing": session.name,
            "lights": len(session.entities),
            "step": session.step,
            "skipped_steps": session.skipped,
            "moving": session.task is not None and not session.task.done(),
            "restores_on_stop": sorted(session.snapshot),
        }

    # ---- Sending -----------------------------------------------------------

    async def _pace(self, network: str) -> None:
        """Wait until this network may take another command."""
        gap = 1 / self.commands_per_second
        now = self.hass.loop.time()
        wait = self._last_sent.get(network, 0) + gap - now
        if wait > 0:
            await asyncio.sleep(wait)
        self._last_sent[network] = self.hass.loop.time()

    async def _send(self, call: Call, fade: float, context: Context) -> bool:
        """Send one command, asking again if there is no answer."""
        data: dict[str, Any] = {
            ATTR_ENTITY_ID: list(call.entities),
            ATTR_TRANSITION: fade,
        }
        if call.paint.brightness:
            service = SERVICE_TURN_ON
            data[ATTR_BRIGHTNESS] = call.paint.brightness
            if call.paint.hs is not None:
                data[ATTR_HS_COLOR] = list(call.paint.hs)
            elif call.paint.kelvin is not None:
                data[ATTR_COLOR_TEMP_KELVIN] = call.paint.kelvin
        else:
            service = SERVICE_TURN_OFF
            if self._session is not None:
                now = self.hass.loop.time()
                for entity in call.entities:
                    self._session.commanded_off[entity] = now
        for attempt in range(self.timing.retries + 1):
            await self._pace(call.network)
            try:
                await self.hass.services.async_call(
                    LIGHT_DOMAIN, service, data, blocking=True, context=context
                )
            except HomeAssistantError as error:
                _LOGGER.debug(
                    "No answer from %s (try %s): %s", call.entities, attempt + 1, error
                )
                await asyncio.sleep(self.timing.retry_pause)
            else:
                return True
        _LOGGER.warning(
            "Lightstage: %s did not answer after %s tries",
            ", ".join(call.entities),
            self.timing.retries + 1,
        )
        return False

    async def _paint(
        self, calls: list[Call], fade: float, context: Context
    ) -> list[str]:
        """Send a frame. Returns the lights whose command never got through."""
        silent: list[str] = []
        for call in calls:
            if not await self._send(call, fade, context):
                silent.extend(call.entities)
        return silent

    def _not_as_asked(self, frame: dict[str, Paint]) -> dict[str, str]:
        """Lights that are not what the frame says, with what they are."""
        wrong: dict[str, str] = {}
        for entity, paint in frame.items():
            state = self.hass.states.get(entity)
            if state is None or state.state == STATE_UNAVAILABLE:
                wrong[entity] = "is unavailable"
            elif not paint.brightness:
                if state.state == STATE_ON:
                    wrong[entity] = "should be off, is on"
            elif state.state != STATE_ON:
                wrong[entity] = f"should be on, is {state.state}"
            else:
                level = state.attributes.get(ATTR_BRIGHTNESS)
                if level is not None and abs(level - paint.brightness) > 1:
                    wrong[entity] = f"should be at {paint.brightness}, is at {level}"
        return wrong

    # ---- Adaptive Lighting -------------------------------------------------

    def _adaptive_switches(self, entities: list[str]) -> dict[str, list[str]]:
        """Adaptive Lighting switch -> the lights in play that it repaints."""
        if not self.hass.services.has_service(ADAPTIVE_LIGHTING, "set_manual_control"):
            return {}
        registry = er.async_get(self.hass)
        out: dict[str, list[str]] = {}
        for entry in self.hass.config_entries.async_entries(ADAPTIVE_LIGHTING):
            configured = entry.options.get("lights") or entry.data.get("lights") or []
            lights = [light for light in configured if light in entities]
            if not lights:
                continue
            switches = sorted(
                item.entity_id
                for item in er.async_entries_for_config_entry(registry, entry.entry_id)
                if item.domain == "switch"
                and not item.entity_id.endswith(_AL_SUB_SWITCHES)
            )
            if switches:
                out[switches[0]] = lights
        return out

    async def _stand_aside(self, session: _Session, manual: bool) -> None:
        """Ask Adaptive Lighting to leave our lights alone, or take them back."""
        if manual:
            session.held = self._adaptive_switches(session.entities)
        for switch, lights in session.held.items():
            try:
                await self.hass.services.async_call(
                    ADAPTIVE_LIGHTING,
                    "set_manual_control",
                    {
                        ATTR_ENTITY_ID: switch,
                        "lights": lights,
                        "manual_control": manual,
                    },
                    blocking=True,
                    context=session.context,
                )
            except HomeAssistantError as error:
                _LOGGER.warning("Adaptive Lighting did not stand aside: %s", error)

    # ---- Sessions ----------------------------------------------------------

    async def _begin(self, name: str, entities: list[str]) -> _Session:
        """Take the lights: end what was playing, keep what the lights were."""
        previous = self._session
        snapshot: dict[str, State] = {}
        if previous is not None:
            # What the lights were before the first scene is what stop restores.
            snapshot = previous.snapshot
            await self._end(previous, release=True)
        for entity in entities:
            state = self.hass.states.get(entity)
            if entity not in snapshot and state is not None:
                snapshot[entity] = state
        session = _Session(name, Context(), entities, snapshot)
        self._session = session
        self.last_stop = None
        self._changed()
        session.unsub = async_track_state_change_event(
            self.hass, entities, self._light_changed
        )
        return session

    async def _end(self, session: _Session, release: bool) -> None:
        """Let go of the lights without touching them."""
        if session.unsub:
            session.unsub()
            session.unsub = None
        if session.timer:
            session.timer.cancel()
            session.timer = None
        task = session.task
        session.task = None
        if task is not None and task is not asyncio.current_task() and not task.done():
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
        if release:
            await self._stand_aside(session, manual=False)
        if self._session is session:
            self._session = None
            self._changed()

    @callback
    def _light_changed(self, event: Event[EventStateChangedData]) -> None:
        """Someone switching off a light the scene has on stops the scene."""
        session = self._session
        new = event.data["new_state"]
        if (
            session is None
            or new is None
            or new.state
            not in (
                STATE_OFF,
                STATE_UNAVAILABLE,
            )
        ):
            return
        entity = event.data["entity_id"]
        if event.context.id == session.context.id:
            return
        if event.context.parent_id == session.context.id:
            return
        paint = session.frame.get(entity)
        if paint is None or not paint.brightness:
            return
        told_off = session.commanded_off.get(entity)
        if told_off is not None and (
            self.hass.loop.time() - told_off < self.timing.off_grace
        ):
            return
        _LOGGER.debug("%s was switched off: stopping %s", entity, session.name)
        self._entry.async_create_background_task(
            self.hass,
            self.async_stop(restore=False, reason=f"{entity} was switched off"),
            "lightstage stop",
        )

    # ---- Playing -----------------------------------------------------------

    async def async_play(
        self, compiled: Compiled, once: bool = False
    ) -> dict[str, Any]:
        """Put a scene on the lights. Returns what the first frame achieved.

        Raises `ValueError` if the scene has problems: it is the caller's job
        to check first, and this is the last line that keeps a refused scene
        from reaching a light.
        """
        if not compiled.ok or not compiled.frames:
            raise ValueError("; ".join(compiled.problems) or "the scene has no frames")
        session = await self._begin(compiled.name, compiled.entities())
        frame, calls = compiled.frames[0], compiled.calls[0]
        session.frame = frame

        # A dark light comes on already in the scene's colour. Adaptive
        # Lighting can only be told to leave alone a light that is on, so it
        # is told after the first paint, and then the frame is painted again:
        # coming from bright lights, some bulbs miss the first command.
        fade = min(compiled.fade, self.timing.first_fade)
        await self._paint(calls, fade, session.context)
        await self._stand_aside(session, manual=True)
        await asyncio.sleep(self.timing.settle)
        if self._session is not session:
            return {"playing": None, "stopped": self.last_stop}
        await self._paint(calls, fade, session.context)
        await asyncio.sleep(0)
        wrong = self._not_as_asked(frame)
        if wrong:
            # One more try, light by light, for the ones that are not right.
            network = {e: c.network for c in calls for e in c.entities}
            again = [
                Call((entity,), frame[entity], network.get(entity, "lights"))
                for entity in wrong
            ]
            await self._paint(again, fade, session.context)
            await asyncio.sleep(0)
            wrong = self._not_as_asked(frame)

        result: dict[str, Any] = {
            "playing": compiled.name,
            "lights": len(frame),
            "commands": len(calls),
            "moving": compiled.moves and not once,
            "not_as_asked": [
                f"{compiled.labels.get(e, e)} ({e}): {what}"
                for e, what in wrong.items()
            ],
        }
        if session.held:
            result["adaptive_lighting_standing_aside"] = sorted(session.held)
        if compiled.moves and not once and self._session is session:
            session.task = self._entry.async_create_background_task(
                self.hass, self._run(session, compiled), f"lightstage {compiled.name}"
            )
            self._changed()
        return result

    async def _run(self, session: _Session, compiled: Compiled) -> None:
        """Step through a moving scene until its time is up."""
        loop = self.hass.loop
        step = float(compiled.step or 1)
        started = loop.time()
        ends = started + compiled.lasts * 60 if compiled.lasts else None
        number = 1
        while self._session is session:
            now = loop.time()
            # A frame whose time has passed is skipped, never queued: a slow
            # network must not fall further and further behind.
            due = int((now - started) // step)
            if due > number:
                session.skipped += due - number
                number = due
            wait = started + number * step - now
            if wait > 0:
                await asyncio.sleep(wait)
            if self._session is not session:
                return
            if ends is not None and loop.time() >= ends:
                break
            index = number % len(compiled.frames)
            session.frame = compiled.frames[index]
            session.step = number
            self._changed()
            await self._paint(compiled.calls[index], compiled.fade, session.context)
            number += 1
        # Time is up. The lights stay as they are: three hours on, putting
        # back what was there before could mean bright lights in the night.
        if self._session is session:
            self.last_stop = "its time was up"
            session.task = None
            await self._end(session, release=True)
            self._changed()

    async def async_show(
        self, name: str, paints: dict[str, Paint], seconds: float
    ) -> list[str]:
        """Hold some lights at given paints for a while, then put them back.

        Used to identify bulbs. Returns the lights that did not answer.
        """
        session = await self._begin(name, list(paints))
        session.frame = dict(paints)
        calls = [Call((entity,), paint) for entity, paint in paints.items()]
        silent = await self._paint(calls, 0, session.context)
        await self._stand_aside(session, manual=True)

        @callback
        def _over() -> None:
            session.timer = None
            if self._session is session:
                self._entry.async_create_background_task(
                    self.hass,
                    self.async_stop(reason="identifying was over"),
                    "lightstage identify over",
                )

        session.timer = self.hass.loop.call_later(seconds, _over)
        return silent

    async def async_blink(self, entity: str, times: int, period: float) -> None:
        """Blink one light, then put it back as it was."""
        session = await self._begin(f"blink {entity}", [entity])
        on = Call((entity,), Paint(255))
        off = Call((entity,), Paint(0))
        try:
            for _ in range(times):
                session.frame = {entity: Paint(255)}
                await self._send(on, 0, session.context)
                await asyncio.sleep(period / 2)
                await self._send(off, 0, session.context)
                await asyncio.sleep(period / 2)
        finally:
            if self._session is session:
                await self.async_stop(reason="blinking was over")

    async def async_pattern(
        self, name: str, steps: list[list[str]], step_seconds: float, delay: float
    ) -> None:
        """Step some lights through on and off, then put them back.

        `steps` names the lights that are on in each step; every light named
        anywhere is off in the others. Used to tell bulbs apart on camera.
        Returns once the lights are taken; the steps run on after `delay`.
        """
        entities = sorted({entity for step in steps for entity in step})
        session = await self._begin(name, entities)
        await self._stand_aside(session, manual=True)
        session.task = self._entry.async_create_background_task(
            self.hass,
            self._pattern(session, steps, step_seconds, delay),
            f"lightstage {name}",
        )
        self._changed()

    async def _pattern(
        self,
        session: _Session,
        steps: list[list[str]],
        step_seconds: float,
        delay: float,
    ) -> None:
        loop = self.hass.loop
        start = loop.time() + delay
        on_now: dict[str, bool] = {}
        for index, step in enumerate(steps):
            await asyncio.sleep(max(0.0, start + index * step_seconds - loop.time()))
            if self._session is not session:
                return
            session.step = index
            # Only what changes is sent, so a step costs few commands.
            calls = [
                Call((entity,), Paint(255 if entity in step else 0))
                for entity in session.entities
                if on_now.get(entity) is not (entity in step)
            ]
            on_now = {entity: entity in step for entity in session.entities}
            session.frame = {e: Paint(255 if lit else 0) for e, lit in on_now.items()}
            self._changed()
            await self._paint(calls, 0, session.context)
        await asyncio.sleep(max(0.0, start + len(steps) * step_seconds - loop.time()))
        if self._session is session:
            await self.async_stop(reason="the pattern was over")

    async def async_stop(
        self, restore: bool = True, reason: str = "it was stopped"
    ) -> dict[str, Any]:
        """Stop what is playing. Puts the lights back unless `restore` is False."""
        session = self._session
        if session is None:
            return {"stopped": None, "restored": []}
        self._session = None
        self.last_stop = reason
        self._changed()
        await self._end(session, release=True)
        restored: list[str] = []
        if restore:
            restored = await self._restore(session)
        return {"stopped": session.name, "reason": reason, "restored": restored}

    async def _restore(self, session: _Session) -> list[str]:
        """Put each light back as it was when the first scene started."""
        calls: list[Call] = []
        for entity, was in session.snapshot.items():
            if was.state == STATE_OFF:
                paint = Paint(0)
            elif was.state == STATE_ON:
                mode = was.attributes.get(ATTR_COLOR_MODE)
                hs = was.attributes.get(ATTR_HS_COLOR)
                kelvin = was.attributes.get(ATTR_COLOR_TEMP_KELVIN)
                paint = Paint(
                    int(was.attributes.get(ATTR_BRIGHTNESS) or 255),
                    hs=tuple(hs) if hs and mode != ColorMode.COLOR_TEMP else None,
                    kelvin=int(kelvin)
                    if kelvin and mode == ColorMode.COLOR_TEMP
                    else None,
                )
            else:
                continue  # it was unavailable: there is nothing to put back
            calls.append(Call((entity,), paint))
        # Lights that were on first, so nobody is left in the dark meanwhile.
        calls.sort(key=lambda call: call.paint.brightness == 0)
        context = Context()
        silent = await self._paint(calls, 1, context)
        return [e for call in calls for e in call.entities if e not in silent]

    async def async_shutdown(self) -> None:
        """Let go without touching a light, when Lightstage unloads."""
        if self._session is not None:
            session, self._session = self._session, None
            await self._end(session, release=True)
