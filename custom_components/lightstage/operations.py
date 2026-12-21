"""Everything Lightstage can be asked to do, each defined once.

The same list becomes the Home Assistant actions (services.py) and the AI
tool set (llm_api.py), so a person, an automation and an agent always get the
same behaviour and the same answers. The panel will call these too.

Rules that hold for every operation, whoever calls it:

- Only `play_scene`, `identify` and `stop` (when it restores) ever command a
  light. Everything else reads or edits what Lightstage keeps.
- A scene with problems is never played; the answer says what is wrong.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any

import voluptuous as vol
import yaml
from homeassistant.components.light import DOMAIN as LIGHT_DOMAIN
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from . import importers
from . import layout as lay
from .capabilities import read_caps
from .compiler import Compiled, Options, Paint, compile_scene, select
from .drawing import draw_layout, paint_fill
from .layout import BEAMS, MOUNTS, ROLES, SHAPES, LayoutError
from .palette import IDENTIFY_COLOURS
from .reference import LAYOUT_FORMAT, SCENE_FORMAT
from .store import scene_id_from

if TYPE_CHECKING:
    from . import Runtime


class LightstageError(Exception):
    """Something asked for cannot be done; the message says why."""


@dataclass(frozen=True)
class Field:
    """One thing an operation is told."""

    name: str
    description: str
    validator: Any
    required: bool = False
    example: Any = None
    selector: dict[str, Any] = field(default_factory=lambda: {"text": None})


Handler = Callable[["Runtime", dict[str, Any]], Awaitable[dict[str, Any]]]


@dataclass(frozen=True)
class Operation:
    """One thing Lightstage can be asked to do."""

    name: str
    title: str
    description: str
    handler: Handler
    fields: tuple[Field, ...] = ()
    read_only: bool = False
    lights: bool = False  # may command lights
    icon: str = "mdi:lightbulb-group"

    def schema(self) -> vol.Schema:
        """What the operation accepts."""
        return vol.Schema(
            {
                (vol.Required if f.required else vol.Optional)(
                    f.name, description=f.description
                ): f.validator
                for f in self.fields
            }
        )


# ---- Helpers ----------------------------------------------------------------

_OBJECT = {"object": None}
_BOOL = {"boolean": None}
_ID = vol.All(str, vol.Match(r"^[a-z0-9_]+$"))
_POINT = vol.All([vol.Coerce(float)], vol.Length(min=2, max=3))
_ENTITY = vol.All(str, vol.Match(r"^light\.[a-z0-9_]+$"))


def _select(options: tuple[str, ...]) -> dict[str, Any]:
    return {"select": {"options": list(options)}}


def _doc(value: Any, what: str) -> dict[str, Any]:
    """A document given as a mapping, or as YAML text."""
    if isinstance(value, str):
        try:
            value = yaml.safe_load(value)
        except yaml.YAMLError as error:
            raise LightstageError(
                f"the {what} is not readable YAML: {error}"
            ) from error
    if not isinstance(value, dict):
        raise LightstageError(f"the {what} must be a mapping, or YAML text of one")
    return value


def _scene(rt: Runtime, value: Any) -> dict[str, Any]:
    """A scene given as a mapping, as YAML text, or as a saved scene's ID."""
    if isinstance(value, str) and value in rt.home.scenes:
        return rt.home.scenes[value]
    if isinstance(value, str) and "\n" not in value and ":" not in value:
        raise LightstageError(
            f"no saved scene called `{value}`. Saved: "
            + (", ".join(sorted(rt.home.scenes)) or "none")
        )
    return _doc(value, "scene")


def compile_for(rt: Runtime, scene: dict[str, Any]) -> Compiled:
    """Compile a scene for this home, as its lights are now."""
    try:
        entities = [s.entity for s in rt.home.layout.spots if s.entity]
    except LayoutError:
        entities = []
    return compile_scene(
        scene,
        rt.home.layout_doc,
        rt.home.palette,
        read_caps(rt.hass, entities),
        Options(commands_per_second=rt.player.commands_per_second),
    )


def _summary(rt: Runtime) -> dict[str, Any]:
    layout = rt.home.layout
    return {
        "floors": list(layout.floors),
        "rooms": list(layout.rooms),
        "anchors": list(layout.anchors),
        "fixtures": list(layout.fixtures),
        "spots": len(layout.spots),
        "waiting_for_a_bulb": [s.label for s in layout.waiting()],
    }


def _given(data: dict[str, Any], *skip: str) -> dict[str, Any]:
    """The fields that were given, without the ones that say which thing."""
    out = {k: v for k, v in data.items() if k not in skip and k != "clear"}
    for name in data.get("clear") or []:
        out[name] = None
    return out


# ---- Reading the layout -----------------------------------------------------


async def _formats(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    return {"scene": SCENE_FORMAT, "layout": LAYOUT_FORMAT}


async def _get_layout(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    return {"layout": rt.home.layout_doc, "summary": _summary(rt)}


async def _set_layout(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    doc = _doc(data["layout"], "layout")
    if data.get("keep_other_floors"):
        doc = lay.merge_floors(rt.home.layout_doc, doc)
    rt.home.set_layout(doc)
    return {"summary": _summary(rt)}


async def _describe_room(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    layout = rt.home.layout
    if data.get("room"):
        return {"description": layout.describe_room(data["room"])}
    lines = []
    for room_id in layout.rooms:
        spots = [s for s in layout.spots if s.room == room_id]
        fixtures = sorted({s.fixture for s in spots})
        lines.append(
            f"{room_id} (floor {layout.room_floor[room_id]}): {len(spots)} lights in "
            + (", ".join(fixtures) or "no fixtures")
        )
    return {"description": "\n".join(lines) or "The layout has no rooms yet."}


async def _find_lights(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    layout = rt.home.layout
    problems: list[str] = []
    where = data.get("where") or "all"
    spots = select(_doc(where, "where") if where != "all" else where, layout, problems)
    if problems:
        raise LightstageError("; ".join(problems))
    near = data.get("near")
    if near is None:
        return {"lights": [s.as_dict() for s in spots]}
    if near not in layout.anchors:
        raise LightstageError(
            f"no anchor called `{near}`. Anchors: {', '.join(layout.anchors)}"
        )
    x, y = layout.anchor_point(near)
    floor = layout.anchor_floor[near]
    found = sorted(
        (
            (round(((s.x - x) ** 2 + (s.y - y) ** 2) ** 0.5, 2), s)
            for s in spots
            if s.floor == floor
        ),
        key=lambda pair: pair[0],
    )
    return {"lights": [{**s.as_dict(), "metres_from": d} for d, s in found]}


async def _draw_layout(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    paints = None
    title = "Layout"
    if data.get("scene") is not None:
        compiled = compile_for(rt, _scene(rt, data["scene"]))
        if not compiled.ok:
            raise LightstageError("; ".join(compiled.problems))
        step = data.get("step", 0) % len(compiled.frames)
        paints = {e: p.as_dict() for e, p in compiled.frames[step].items()}
        title = f"{compiled.name}, step {step}"
    return {"svg": draw_layout(rt.home.layout_doc, paints, title)}


async def _unplaced_lights(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    layout = rt.home.layout
    placed = set(layout.by_entity) | {
        f["group"] for f in layout.fixtures.values() if f.get("group")
    }
    registry = er.async_get(rt.hass)
    areas = ar.async_get(rt.hass)
    out = []
    for state in sorted(
        rt.hass.states.async_all(LIGHT_DOMAIN), key=lambda s: s.entity_id
    ):
        if state.entity_id in placed:
            continue
        entry = registry.async_get(state.entity_id)
        area = areas.async_get_area(entry.area_id) if entry and entry.area_id else None
        caps = read_caps(rt.hass, [state.entity_id]).get(state.entity_id)
        out.append(
            {
                "entity": state.entity_id,
                "name": state.name,
                "area": area.id if area else None,
                "colour": bool(caps and caps.colour),
                "is_group": bool(state.attributes.get("entity_id")),
            }
        )
    return {"lights": out}


# ---- Changing the layout ----------------------------------------------------


async def _set_room(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    fields = _given(data, "room", "floor")
    rt.home.set_layout(
        lay.set_room(rt.home.layout_doc, data["room"], data.get("floor"), **fields)
    )
    return {"description": rt.home.layout.describe_room(data["room"])}


async def _set_anchor(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    fields = _given(data, "anchor", "floor")
    rt.home.set_layout(
        lay.set_anchor(rt.home.layout_doc, data["anchor"], data.get("floor"), **fields)
    )
    return {"anchor": rt.home.layout.anchors[data["anchor"]]}


async def _set_fixture(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    fields = _given(data, "fixture", "floor")
    doc = rt.home.layout_doc
    known = any(
        f.get("id") == data["fixture"]
        for floor in doc.get("floors") or []
        for f in floor.get("fixtures") or []
    )
    if not known and "role" not in fields and fields.get("shape") != "path":
        # A first guess from the name. Read it back to the person to correct.
        fields["role"] = lay.guess_role(
            data["fixture"], fields.get("name") or "", fields.get("mount")
        )
    rt.home.set_layout(
        lay.set_fixture(doc, data["fixture"], data.get("floor"), **fields)
    )
    layout = rt.home.layout
    return {
        "fixture": layout.fixtures[data["fixture"]],
        "spots": [s.as_dict() for s in layout.spots if s.fixture == data["fixture"]],
    }


async def _set_light(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    fields = _given(data, "label", "fixture")
    fields.pop("label", None)
    doc = lay.set_light(
        rt.home.layout_doc, data.get("label"), data.get("fixture"), **fields
    )
    rt.home.set_layout(doc)
    layout = rt.home.layout
    if data.get("label") is None:
        fixture = [s for s in layout.spots if s.fixture == data["fixture"]]
        return {"light": fixture[-1].as_dict()}
    wanted = data.get("new_label") or data["label"]
    spot = layout.by_label.get(wanted) or layout.by_entity.get(wanted)
    return {"light": spot.as_dict() if spot else None}


async def _remove(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    rt.home.set_layout(lay.remove(rt.home.layout_doc, data["kind"], data["id"]))
    return {"removed": data["id"], "summary": _summary(rt)}


async def _other_plan(rt: Runtime, source: str) -> Any:
    """Ask another floor plan project, set up in this home, what it holds."""
    hass = rt.hass
    if source == "spatial_context":
        if not hass.services.has_service("spatial_context", "get_map"):
            raise LightstageError(
                "Spatial Context is not set up here. Give its exported map as "
                "`document` instead."
            )
        return await hass.services.async_call(
            "spatial_context", "get_map", {}, blocking=True, return_response=True
        )
    plans = [
        dict(state.attributes)
        for state in hass.states.async_all("sensor")
        if state.entity_id.startswith("sensor.device_floorplan_")
        and "devices" in state.attributes
    ]
    if not plans:
        raise LightstageError(
            "Device Floorplan has no plan here. Give a plan sensor's attributes "
            "as `document` instead."
        )
    return plans


def _lights_of(rt: Runtime, place: importers.Placed) -> list[str]:
    """The lights at a place: those named, and those of its device."""
    registry = er.async_get(rt.hass)
    found = [e for e in place.entities if e.startswith(f"{LIGHT_DOMAIN}.")]
    if place.device and dr.async_get(rt.hass).async_get(place.device):
        found += [
            entry.entity_id
            for entry in er.async_entries_for_device(registry, place.device)
            if entry.domain == LIGHT_DOMAIN
        ]
    return sorted(dict.fromkeys(found))


async def _import_positions(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    source = data["source"]
    given = data.get("document")
    if given is None:
        given = await _other_plan(rt, source)
    elif isinstance(given, str):
        try:
            given = yaml.safe_load(given)
        except yaml.YAMLError as error:
            raise LightstageError(f"the document is not readable: {error}") from error
    read = (
        importers.read_spatial_context
        if source == "spatial_context"
        else importers.read_device_floorplan
    )
    placed, notes = read(given)
    lights = [(entity, place) for place in placed for entity in _lights_of(rt, place)]
    doc, added, more = importers.add_lights(rt.home.layout_doc, lights)
    notes += more
    if not lights:
        notes.append(f"Nothing placed there is a light, of {len(placed)} things.")
    saved = bool(data.get("apply")) and bool(added)
    if saved:
        rt.home.set_layout(doc)
    return {
        "added": added,
        "saved": saved,
        "notes": notes,
        "layout": doc if not saved else None,
        "summary": _summary(rt),
    }


async def _camera_pattern(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    from .camera import CameraError, make_pattern

    layout = rt.home.layout
    entities: list[str] = list(data.get("entities") or [])
    for key, known in (("fixture", layout.fixtures), ("room", layout.rooms)):
        wanted = data.get(key)
        if entities or not wanted:
            continue
        if wanted not in known:
            raise LightstageError(f"no {key} called `{wanted}` in the layout")
        room = wanted if key == "room" else known[wanted].get("room")
        entities = [
            s.entity for s in layout.spots if getattr(s, key) == wanted and s.entity
        ]
        # Bulbs nobody has placed yet, in the same Home Assistant area.
        area = (layout.rooms.get(room or "") or {}).get("area")
        if area:
            unplaced = (await _unplaced_lights(rt, {}))["lights"]
            entities += [
                u["entity"] for u in unplaced if u["area"] == area and not u["is_group"]
            ]
    if not entities:
        raise LightstageError(
            "say which `entities` to run the pattern on, or a `fixture` or `room` "
            "that has lights"
        )
    entities = list(dict.fromkeys(entities))
    for entity in entities:
        if rt.hass.states.get(entity) is None:
            raise LightstageError(f"Home Assistant has no light `{entity}`")
    # A step must leave time to send every command twice over, and to settle.
    least = 2 * len(entities) / rt.player.commands_per_second + 1.0
    step = max(float(data.get("step_seconds") or 2.0), least)
    try:
        pattern = make_pattern(entities, round(step * 2 + 0.499) / 2)
    except CameraError as error:
        raise LightstageError(str(error)) from error
    delay = float(data.get("delay", 8.0))
    steps = [pattern.on_at(index) for index in range(pattern.steps)]
    await rt.player.async_pattern(
        "a pattern for the camera", steps, pattern.step_seconds, delay
    )
    rt.player.last_pattern = pattern
    return {
        "lights": entities,
        "starts_in": delay,
        "steps": pattern.steps,
        "step_seconds": pattern.step_seconds,
        "seconds": pattern.seconds,
        "ask": (
            "Film the lights now, without moving the phone, for "
            f"{delay + pattern.seconds + 2:.0f} seconds: until they have all "
            "come back as they were. Then give "
            "the video to the panel."
        ),
    }


async def _match_bulbs(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    rt.home.set_layout(
        lay.match_bulbs(rt.home.layout_doc, data["fixture"], data["entities"])
    )
    restored = await rt.player.async_stop(reason="the bulbs were matched")
    layout = rt.home.layout
    return {
        "spots": [s.as_dict() for s in layout.spots if s.fixture == data["fixture"]],
        "still_waiting": [s.label for s in layout.waiting()],
        "lights_put_back": restored["restored"],
    }


async def _identify(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    layout = rt.home.layout
    entities: list[str] = list(data.get("entities") or [])
    fixture_id = data.get("fixture")
    if not entities and fixture_id:
        if fixture_id not in layout.fixtures:
            raise LightstageError(f"no fixture called `{fixture_id}` in the layout")
        fixture = layout.fixtures[fixture_id]
        entities = [
            s.entity for s in layout.spots if s.fixture == fixture_id and s.entity
        ]
        # Bulbs nobody has placed yet, in the same Home Assistant area.
        area = (layout.rooms.get(fixture.get("room") or "") or {}).get("area")
        if area:
            unplaced = (await _unplaced_lights(rt, {}))["lights"]
            entities += [
                u["entity"] for u in unplaced if u["area"] == area and not u["is_group"]
            ]
    if not entities:
        raise LightstageError(
            "say which `entities` to identify, or a `fixture` whose room has a "
            "Home Assistant `area` with unplaced lights in it"
        )
    for entity in entities:
        if rt.hass.states.get(entity) is None:
            raise LightstageError(f"Home Assistant has no light `{entity}`")

    if data.get("method", "colour") == "blink":
        if len(entities) != 1:
            raise LightstageError("blink identifies one light at a time")
        await rt.player.async_blink(entities[0], data.get("times", 3), 2.0)
        return {
            "blinked": entities[0],
            "ask": "Which light blinked? Then set its spot's entity with set_light.",
        }

    caps = read_caps(rt.hass, entities)
    colourful = [e for e in entities if e in caps and caps[e].colour]
    white_only = [e for e in entities if e not in colourful]
    now, later = colourful[: len(IDENTIFY_COLOURS)], colourful[len(IDENTIFY_COLOURS) :]
    if not now:
        raise LightstageError(
            "none of these lights can show colour; identify them one at a time "
            "with method `blink`"
        )
    paints = {
        entity: Paint(128, hs=hs, name=name)
        for entity, (name, hs) in zip(now, IDENTIFY_COLOURS, strict=False)
    }
    seconds = float(data.get("seconds", 180))
    silent = await rt.player.async_show("identifying bulbs", paints, seconds)
    return {
        "colours": [
            {
                "colour": paint.name,
                "entity": entity,
                "fill": paint_fill({"brightness": paint.brightness, "hs": paint.hs}),
            }
            for entity, paint in paints.items()
        ],
        "did_not_answer": silent,
        "white_only": white_only,
        "not_shown_yet": later,
        "ask": (
            "Ask the person to read the colours off in the fixture's order "
            "(around the ring, along the row), then call match_bulbs with the "
            "entities in that order. The lights go back to what they were when "
            f"the bulbs are matched, on stop, or after {seconds:g} seconds."
        ),
    }


# ---- Scenes -----------------------------------------------------------------


async def _check_scene(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    return compile_for(rt, _scene(rt, data["scene"])).report()


async def _scene_frames(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    compiled = compile_for(rt, _scene(rt, data["scene"]))
    return {
        "ok": compiled.ok,
        "problems": compiled.problems,
        "table": compiled.table(),
        "steps": compiled.steps(),
    }


async def _play_scene(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    compiled = compile_for(rt, _scene(rt, data["scene"]))
    if not compiled.ok:
        raise LightstageError(
            "the scene was not played: " + "; ".join(compiled.problems)
        )
    result = await rt.player.async_play(compiled, once=data.get("once", False))
    result["waiting"] = compiled.waiting
    result["cannot"] = compiled.cannot
    return result


async def _stop(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    return await rt.player.async_stop(restore=data.get("restore", True))


async def _status(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    return rt.player.status()


async def _save_scene(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    scene = _scene(rt, data["scene"])
    compiled = compile_for(rt, scene)
    if not compiled.ok:
        raise LightstageError(
            "the scene was not saved: " + "; ".join(compiled.problems)
        )
    scene_id = data.get("scene_id") or scene_id_from(compiled.name)
    rt.home.save_scene(scene, scene_id)
    return {
        "scene_id": scene_id,
        "note": "It is now a Home Assistant scene entity that anyone can turn on.",
        "waiting": compiled.waiting,
        "cannot": compiled.cannot,
    }


async def _list_scenes(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    return {
        "scenes": [
            {
                "scene_id": scene_id,
                "name": scene.get("name"),
                "description": scene.get("description"),
                "moves": bool(scene.get("step")),
            }
            for scene_id, scene in sorted(rt.home.scenes.items())
        ]
    }


async def _get_scene(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    if data["scene_id"] not in rt.home.scenes:
        raise LightstageError(f"no saved scene called `{data['scene_id']}`")
    return {"scene_id": data["scene_id"], "scene": rt.home.scenes[data["scene_id"]]}


async def _delete_scene(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    rt.home.delete_scene(data["scene_id"])
    return {"deleted": data["scene_id"]}


async def _get_palette(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    return {"palette": rt.home.palette}


async def _set_colour(rt: Runtime, data: dict[str, Any]) -> dict[str, Any]:
    if data.get("remove"):
        rt.home.set_colour(data["name"], None)
        return {"removed": data["name"]}
    entry = {k: data[k] for k in ("hs", "kelvin", "note") if k in data}
    rt.home.set_colour(data["name"], entry)
    return {"name": data["name"], "colour": entry}


# ---- The list ---------------------------------------------------------------

_SCENE = Field(
    "scene",
    "The scene: a mapping in the scene format, the same as YAML text, or the ID "
    "of a saved scene.",
    vol.Any(dict, str),
    required=True,
    example="evening",
    selector=_OBJECT,
)
_CLEAR = Field(
    "clear",
    "Names of fields to remove from it.",
    [str],
    example=["switch"],
    selector=_OBJECT,
)
_FLOOR = Field(
    "floor",
    "The floor's ID. Needed only for something new when the home has more than "
    "one floor.",
    _ID,
    example="ground",
)
_CHARACTER = (
    Field("role", "What the light is for.", vol.In(ROLES), selector=_select(ROLES)),
    Field("mount", "How it is mounted.", vol.In(MOUNTS), selector=_select(MOUNTS)),
    Field("beam", "Where its light goes.", vol.In(BEAMS), selector=_select(BEAMS)),
)

OPERATIONS: tuple[Operation, ...] = (
    Operation(
        "formats",
        "Read the formats",
        "The scene format and the layout format in brief. Read this before "
        "writing a scene or a layout. Touches no light.",
        _formats,
        read_only=True,
        icon="mdi:book-open-variant-outline",
    ),
    Operation(
        "get_layout",
        "Read the layout",
        "Read the whole layout: every floor, room, anchor, fixture and light "
        "spot, in metres. Touches no light.",
        _get_layout,
        read_only=True,
        icon="mdi:floor-plan",
    ),
    Operation(
        "set_layout",
        "Replace the layout",
        "Replace the whole layout with a new document, for instance one made "
        "from a scan or written by hand. With `keep_other_floors`, only the "
        "floors in the new document are replaced or added. Refused, with the "
        "reasons, if it is not sound. Touches no light.",
        _set_layout,
        (
            Field(
                "layout",
                "The layout document: a mapping, or the same as YAML text.",
                vol.Any(dict, str),
                required=True,
                selector=_OBJECT,
            ),
            Field(
                "keep_other_floors",
                "Keep the floors the new document does not mention (default "
                "false: the new document is the whole layout).",
                bool,
                selector=_BOOL,
            ),
        ),
        icon="mdi:floor-plan",
    ),
    Operation(
        "describe_room",
        "Describe a room",
        "A room in a few lines: its size, anchors, fixtures and every light "
        "spot with its position. With no room, one line for each room in the "
        "home. Touches no light.",
        _describe_room,
        (Field("room", "The room's ID.", _ID, example="living"),),
        read_only=True,
        icon="mdi:text-box-search-outline",
    ),
    Operation(
        "find_lights",
        "Find lights",
        "Find lights by place and character, the same way a scene selects "
        "them, and optionally sorted by distance from an anchor: what is near "
        "the sofa. Touches no light.",
        _find_lights,
        (
            Field(
                "where",
                "Which lights, in the scene format's `where`: room, floor, "
                "fixture, role, mount, beam, x_min, x_max, y_min, y_max, above, "
                "below, nearest, within, except. Leave out for all lights.",
                vol.Any(dict, str),
                example={"room": "living", "role": "general"},
                selector=_OBJECT,
            ),
            Field(
                "near",
                "An anchor's ID. The lights on its floor are sorted nearest "
                "first, each with its distance in metres.",
                _ID,
                example="sofa",
            ),
        ),
        read_only=True,
        icon="mdi:lightbulb-question-outline",
    ),
    Operation(
        "draw_layout",
        "Draw the layout",
        "The layout as an SVG drawing with a label on every light spot, for a "
        "person to look at and answer against. With a scene, the drawing shows "
        "one step of it in colour. Touches no light.",
        _draw_layout,
        (
            Field(
                "scene",
                "A scene to show on the plan: a mapping, YAML text, or a saved "
                "scene's ID.",
                vol.Any(dict, str),
                example="evening",
                selector=_OBJECT,
            ),
            Field(
                "step",
                "Which step of the scene to show.",
                vol.All(vol.Coerce(int), vol.Range(min=0)),
                example=0,
                selector={"number": {"min": 0, "mode": "box"}},
            ),
        ),
        read_only=True,
        icon="mdi:draw",
    ),
    Operation(
        "unplaced_lights",
        "List lights not in the layout",
        "Every light Home Assistant has that is at no spot in the layout yet, "
        "with its area and whether it can show colour. Touches no light.",
        _unplaced_lights,
        read_only=True,
        icon="mdi:lightbulb-off-outline",
    ),
    Operation(
        "set_room",
        "Add or change a room",
        "Add a room, or change one: its outline, ceiling height, or Home "
        "Assistant area. Touches no light.",
        _set_room,
        (
            Field("room", "The room's ID.", _ID, required=True, example="study"),
            _FLOOR,
            Field("name", "What people call it.", str, example="Study"),
            Field("area", "The Home Assistant area ID it matches.", str),
            Field(
                "outline",
                "Its corners in order, each [x, y] in metres.",
                vol.All([_POINT], vol.Length(min=3)),
                example=[[0, 0], [3, 0], [3, 3], [0, 3]],
                selector=_OBJECT,
            ),
            Field(
                "height",
                "Ceiling height in metres.",
                vol.All(vol.Coerce(float), vol.Range(min=0.5, max=20)),
                example=2.4,
                selector={
                    "number": {"min": 0.5, "max": 20, "step": 0.01, "mode": "box"}
                },
            ),
            _CLEAR,
        ),
        icon="mdi:floor-plan",
    ),
    Operation(
        "set_anchor",
        "Add or move an anchor",
        "Add an anchor, a named place scenes can aim at such as the sofa or "
        "the TV, or move one. Touches no light.",
        _set_anchor,
        (
            Field("anchor", "The anchor's ID.", _ID, required=True, example="sofa"),
            _FLOOR,
            Field(
                "at",
                "Where it is: [x, y] in metres on its floor's plan.",
                _POINT,
                example=[1.4, 3.2],
                selector=_OBJECT,
            ),
            Field("room", "The room it is in.", _ID, example="living"),
            Field("name", "What people call it.", str),
            Field(
                "estimated",
                "True if the position was not measured.",
                bool,
                selector=_BOOL,
            ),
            _CLEAR,
        ),
        icon="mdi:map-marker-plus-outline",
    ),
    Operation(
        "set_fixture",
        "Add or change a fixture",
        "Add a fixture (one lamp, a ring, a row, a grid of lights, or a strip "
        "along a path), or change one. `lights` replaces all of its light "
        "spots; list them in physical order. A new spot has `entity: null` "
        "until its bulb is matched. Touches no light.",
        _set_fixture,
        (
            Field(
                "fixture", "The fixture's ID.", _ID, required=True, example="chandelier"
            ),
            _FLOOR,
            Field("room", "The room it is in.", _ID, example="living"),
            Field("name", "What people call it.", str),
            Field(
                "shape",
                "How its lights are arranged.",
                vol.In(SHAPES),
                selector=_select(SHAPES),
            ),
            Field(
                "lights",
                "Its light spots in physical order, each a mapping with `at` "
                "([x, y] or [x, y, z] in metres) and `entity` (or null), and "
                "optionally label, role, mount, beam, estimated.",
                [dict],
                example=[{"entity": None, "at": [2.6, 2.0, 2.1]}],
                selector=_OBJECT,
            ),
            Field(
                "group", "The light entity that switches the whole fixture.", _ENTITY
            ),
            Field(
                "switch",
                "A name for the wall switch that cuts its power. Fixtures with "
                "the same name share a switch.",
                str,
                example="living_wall",
            ),
            *_CHARACTER,
            Field(
                "path",
                "For shape `path`: the points the strip runs through.",
                vol.All([_POINT], vol.Length(min=2)),
                selector=_OBJECT,
            ),
            Field(
                "entity",
                "For shape `path`: the strip's light entity.",
                vol.Any(None, _ENTITY),
            ),
            _CLEAR,
        ),
        icon="mdi:ceiling-light-multiple-outline",
    ),
    Operation(
        "set_light",
        "Add, move or describe a light",
        "Move or describe one light spot, named by its label or by the entity "
        "at it. Or, with `fixture` and no `label`, add a new spot to the end of "
        "that fixture. Touches no light.",
        _set_light,
        (
            Field(
                "label",
                "The spot's label (as on the drawing), or the entity at it.",
                str,
                example="chandelier/3",
            ),
            Field("fixture", "To add a new spot: the fixture to add it to.", _ID),
            Field(
                "at",
                "Where it is: [x, y] or [x, y, z] in metres.",
                _POINT,
                example=[2.6, 2.0, 2.1],
                selector=_OBJECT,
            ),
            Field(
                "entity",
                "The light entity at this spot, or null if none is matched.",
                vol.Any(None, _ENTITY),
            ),
            Field("new_label", "A new label for the spot.", str),
            *_CHARACTER,
            Field(
                "estimated",
                "True if the position was not measured.",
                bool,
                selector=_BOOL,
            ),
            _CLEAR,
        ),
        icon="mdi:lightbulb-on-outline",
    ),
    Operation(
        "remove",
        "Remove from the layout",
        "Remove a room, anchor, fixture or light spot from the layout. A room "
        "that still has fixtures in it cannot be removed. Touches no light.",
        _remove,
        (
            Field(
                "kind",
                "What to remove.",
                vol.In(("room", "anchor", "fixture", "light")),
                required=True,
                selector=_select(("room", "anchor", "fixture", "light")),
            ),
            Field("id", "Its ID, or for a light its label.", str, required=True),
        ),
        icon="mdi:delete-outline",
    ),
    Operation(
        "identify",
        "Identify bulbs",
        "TURNS LIGHTS ON. Find out which bulb is at which spot. By colour (the "
        "default): the given bulbs, or a fixture's bulbs and the unplaced "
        "lights in its room's area, each show a different colour at once, and "
        "a person reads the colours off in order. By blink: one bulb blinks. "
        "The lights are put back afterwards. Only call this when the person "
        "is in the room and expecting it.",
        _identify,
        (
            Field(
                "fixture",
                "The fixture whose bulbs to identify.",
                _ID,
                example="chandelier",
            ),
            Field(
                "entities",
                "Or: exactly these light entities.",
                [_ENTITY],
                selector={"entity": {"domain": "light", "multiple": True}},
            ),
            Field(
                "method",
                "`colour` for all at once, `blink` for one white-only bulb.",
                vol.In(("colour", "blink")),
                selector=_select(("colour", "blink")),
            ),
            Field(
                "seconds",
                "How long the colours stay before the lights are put back.",
                vol.All(vol.Coerce(float), vol.Range(min=5, max=900)),
                example=180,
                selector={"number": {"min": 5, "max": 900, "mode": "box"}},
            ),
            Field(
                "times",
                "How many times to blink.",
                vol.All(vol.Coerce(int), vol.Range(min=1, max=10)),
                example=3,
                selector={"number": {"min": 1, "max": 10, "mode": "box"}},
            ),
        ),
        lights=True,
        icon="mdi:lightbulb-question",
    ),
    Operation(
        "import_positions",
        "Bring in light positions",
        "Take the places of lights from another floor plan project set up in "
        "this home: Spatial Context or Device Floorplan. Each light it has "
        "placed on a measured plan is added where it is, in a room of the "
        "same name; lights already in the layout are left alone. Without "
        "`apply` nothing is saved and the layout that would result is "
        "returned to look at. Touches no light.",
        _import_positions,
        (
            Field(
                "source",
                "Where the positions come from.",
                vol.In(importers.SOURCES),
                required=True,
                selector=_select(importers.SOURCES),
                example="spatial_context",
            ),
            Field(
                "document",
                "The other project's own export, if it is not set up here: "
                "Spatial Context's map, or the attributes of a Device "
                "Floorplan plan sensor. A mapping, or the same as text.",
                vol.Any(dict, list, str),
                selector=_OBJECT,
            ),
            Field(
                "apply",
                "Save the result (default false: only show it).",
                bool,
                selector=_BOOL,
            ),
        ),
        icon="mdi:import",
    ),
    Operation(
        "camera_pattern",
        "Play the pattern for a camera",
        "Step some lights through a coded pattern of on and off, to be filmed "
        "on a phone: every light flashes together, then each follows its own "
        "code, then all are put back as they were. The video, given to the "
        "panel, says which bulb is where in the picture. Changes lights, and "
        "takes about half a minute.",
        _camera_pattern,
        (
            Field(
                "entities",
                "The lights to tell apart.",
                [_ENTITY],
                selector={"entity": {"domain": "light", "multiple": True}},
            ),
            Field("fixture", "Or a fixture: its bulbs.", _ID, example="chandelier"),
            Field("room", "Or a room: every light in it.", _ID, example="living"),
            Field(
                "delay",
                "Seconds to wait before the pattern starts, to begin filming "
                "(default 8).",
                vol.All(vol.Coerce(float), vol.Range(min=0, max=60)),
                selector={"number": {"min": 0, "max": 60, "unit_of_measurement": "s"}},
            ),
            Field(
                "step_seconds",
                "How long each step is held (default 2, and longer when there "
                "are many lights).",
                vol.All(vol.Coerce(float), vol.Range(min=0.5, max=10)),
                selector={"number": {"min": 0.5, "max": 10, "step": 0.5}},
            ),
        ),
        lights=True,
        icon="mdi:cellphone-screenshot",
    ),
    Operation(
        "match_bulbs",
        "Match bulbs to a fixture's spots",
        "Say which bulb is at each spot of a fixture, in the fixture's "
        "physical order, as a person read them off. Ends an identification "
        "and puts those lights back as they were.",
        _match_bulbs,
        (
            Field(
                "fixture", "The fixture's ID.", _ID, required=True, example="chandelier"
            ),
            Field(
                "entities",
                "One light entity for each spot, in order. Null leaves a spot waiting.",
                [vol.Any(None, _ENTITY)],
                required=True,
                selector=_OBJECT,
            ),
        ),
        lights=True,
        icon="mdi:lightbulb-group-outline",
    ),
    Operation(
        "check_scene",
        "Check a scene",
        "Check a scene: problems that stop it from playing, which lights each "
        "layer selects, spots still waiting for a bulb, what these lights "
        "cannot do and what they get instead, and what each step costs the "
        "network. Touches no light.",
        _check_scene,
        (_SCENE,),
        read_only=True,
        icon="mdi:check-decagram-outline",
    ),
    Operation(
        "scene_frames",
        "Read a scene's frames",
        "Every step of a scene as a table to read, and as data: what each "
        "light is set to. Touches no light.",
        _scene_frames,
        (_SCENE,),
        read_only=True,
        icon="mdi:table",
    ),
    Operation(
        "play_scene",
        "Play a scene",
        "TURNS LIGHTS ON. Put a scene on the real lights. It records what the "
        "lights were first, so that stop can put them back. A moving scene "
        "keeps running until stopped, until one of its lights is switched off, "
        "or until its time is up. A scene with problems is refused. Only call "
        "this when asked to.",
        _play_scene,
        (
            _SCENE,
            Field(
                "once",
                "Set the first step only, even if the scene moves.",
                bool,
                selector=_BOOL,
            ),
        ),
        lights=True,
        icon="mdi:play",
    ),
    Operation(
        "stop",
        "Stop the scene",
        "Stop what is playing and put the lights back as they were before it "
        "started. With `restore: false` the lights are left as the scene set "
        "them.",
        _stop,
        (
            Field(
                "restore",
                "Put the lights back as they were (default true).",
                bool,
                selector=_BOOL,
            ),
        ),
        lights=True,
        icon="mdi:stop",
    ),
    Operation(
        "status",
        "What is playing",
        "What is playing now, which step it is on, and why the last scene "
        "stopped. Touches no light.",
        _status,
        read_only=True,
        icon="mdi:information-outline",
    ),
    Operation(
        "save_scene",
        "Save a scene",
        "Keep a scene. It becomes a Home Assistant scene entity, so "
        "automations, voice assistants and other apps can turn it on. A scene "
        "with problems is refused. Touches no light.",
        _save_scene,
        (
            _SCENE,
            Field(
                "scene_id",
                "An ID to save it under. Made from its name when left out.",
                _ID,
                example="evening",
            ),
        ),
        icon="mdi:content-save-outline",
    ),
    Operation(
        "list_scenes",
        "List saved scenes",
        "The saved scenes. Touches no light.",
        _list_scenes,
        read_only=True,
        icon="mdi:format-list-bulleted",
    ),
    Operation(
        "get_scene",
        "Read a saved scene",
        "A saved scene, as it was written. Touches no light.",
        _get_scene,
        (
            Field(
                "scene_id",
                "The saved scene's ID.",
                _ID,
                required=True,
                example="evening",
            ),
        ),
        read_only=True,
        icon="mdi:file-document-outline",
    ),
    Operation(
        "delete_scene",
        "Delete a saved scene",
        "Forget a saved scene and remove its scene entity. Touches no light.",
        _delete_scene,
        (
            Field(
                "scene_id",
                "The saved scene's ID.",
                _ID,
                required=True,
                example="evening",
            ),
        ),
        icon="mdi:delete-outline",
    ),
    Operation(
        "get_palette",
        "Read the palette",
        "The home's named colours, with notes on what was learned about them. "
        "Touches no light.",
        _get_palette,
        read_only=True,
        icon="mdi:palette-outline",
    ),
    Operation(
        "set_colour",
        "Add or change a colour",
        "Add a colour to the palette, change one, or remove one. A colour "
        "belongs in the palette once it has been seen in the room and judged "
        "right; say what was learned in `note`. Touches no light.",
        _set_colour,
        (
            Field("name", "The colour's name.", _ID, required=True, example="amber"),
            Field(
                "hs",
                "Hue (0 to 360) and saturation (0 to 100).",
                vol.All([vol.Coerce(float)], vol.Length(min=2, max=2)),
                example=[28, 100],
                selector=_OBJECT,
            ),
            Field(
                "kelvin",
                "For a white: its colour temperature.",
                vol.All(vol.Coerce(int), vol.Range(min=1000, max=10000)),
                example=2700,
                selector={"number": {"min": 1000, "max": 10000, "mode": "box"}},
            ),
            Field("note", "What was learned about it by eye.", str),
            Field("remove", "True to remove the colour.", bool, selector=_BOOL),
        ),
        icon="mdi:palette",
    ),
)

BY_NAME = {operation.name: operation for operation in OPERATIONS}


async def async_run(rt: Runtime, name: str, data: dict[str, Any]) -> dict[str, Any]:
    """Run an operation. Raises `LightstageError` with the reason if it cannot."""
    try:
        return await BY_NAME[name].handler(rt, data)
    except LayoutError as error:
        raise LightstageError("; ".join(error.problems)) from error
    except ValueError as error:
        raise LightstageError(str(error)) from error
