"""What Lightstage keeps: the layout, the palette and the saved scenes.

One versioned file in Home Assistant's storage. A layout is a floor plan of a
home, so it stays there and nowhere else.
"""

from __future__ import annotations

import copy
import re
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store

from .const import (
    SIGNAL_CHANGED,
    SIGNAL_SCENES_CHANGED,
    STORAGE_KEY,
    STORAGE_MINOR_VERSION,
    STORAGE_VERSION,
)
from .layout import Layout, LayoutError, empty_layout, migrate_layout, validate_layout
from .palette import STARTER_PALETTE, colour_problem
from .plans import DEFAULT_PLAN, delete_all

_SAVE_DELAY = 1.0


class LightstageStore(Store[dict[str, Any]]):
    """The stored file, with the place where format changes are applied."""

    async def _async_migrate_func(
        self,
        old_major_version: int,
        old_minor_version: int,
        old_data: dict[str, Any],
    ) -> dict[str, Any]:
        """Bring a file written by an older Lightstage up to date.

        The stored file has its own version for changes to its shape. The
        layout inside it carries its own `version` too and is migrated by
        `migrate_layout`, the same function an imported layout goes through.
        """
        if old_major_version > STORAGE_VERSION:
            raise NotImplementedError
        data = dict(old_data)
        if isinstance(data.get("layout"), dict):
            data["layout"] = migrate_layout(data["layout"])
        return data


def scene_id_from(name: str) -> str:
    """An ID for a scene from what people call it."""
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_") or "scene"


class Home:
    """The layout, palette and scenes of this home, loaded and kept."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store = LightstageStore(
            hass, STORAGE_VERSION, STORAGE_KEY, minor_version=STORAGE_MINOR_VERSION
        )
        self.layout_doc: dict[str, Any] = empty_layout()
        self.palette: dict[str, dict[str, Any]] = copy.deepcopy(STARTER_PALETTE)
        self.scenes: dict[str, dict[str, Any]] = {}
        # Where each floor's plan image sits on the plan. The pictures
        # themselves are files beside the store; see plans.py.
        self.plans: dict[str, dict[str, Any]] = {}

    async def async_load(self) -> None:
        """Read what was kept. A new home starts empty, with the starter palette."""
        data = await self._store.async_load()
        if not data:
            return
        layout = data.get("layout")
        if isinstance(layout, dict):
            self.layout_doc = migrate_layout(layout)
        if isinstance(data.get("palette"), dict):
            self.palette = data["palette"]
        if isinstance(data.get("scenes"), dict):
            self.scenes = data["scenes"]
        if isinstance(data.get("plans"), dict):
            self.plans = data["plans"]

    @property
    def is_empty(self) -> bool:
        """Whether nothing has been set up yet."""
        return not self.layout_doc.get("floors") and not self.scenes

    @property
    def layout(self) -> Layout:
        """The layout, checked and flattened."""
        return Layout(self.layout_doc)

    @callback
    def _save(self) -> None:
        self._store.async_delay_save(self._data, _SAVE_DELAY)

    @callback
    def _data(self) -> dict[str, Any]:
        return {
            "layout": self.layout_doc,
            "palette": self.palette,
            "scenes": self.scenes,
            "plans": self.plans,
        }

    @callback
    def set_layout(self, doc: dict[str, Any]) -> None:
        """Replace the layout. Refused, with the reasons, if it is not sound."""
        doc = migrate_layout(copy.deepcopy(doc))
        problems = validate_layout(doc)
        if problems:
            raise LayoutError(problems)
        self.layout_doc = doc
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_CHANGED, "layout")

    @callback
    def set_colour(self, name: str, entry: dict[str, Any] | None) -> None:
        """Add or change a colour in the palette, or remove it with None."""
        if entry is None:
            self.palette.pop(name, None)
        else:
            problem = colour_problem(entry)
            if name == "off" or not re.match(r"^[a-z0-9_]+$", name):
                problem = "a colour name is lower-case letters, digits, underscores"
            if problem:
                raise LayoutError([f"colour `{name}`: {problem}"])
            self.palette[name] = entry
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_CHANGED, "palette")

    @callback
    def save_scene(self, scene: dict[str, Any], scene_id: str | None = None) -> str:
        """Keep a scene. Returns its ID."""
        scene_id = scene_id or scene_id_from(str(scene.get("name") or ""))
        self.scenes[scene_id] = copy.deepcopy(scene)
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_SCENES_CHANGED)
        async_dispatcher_send(self.hass, SIGNAL_CHANGED, "scenes")
        return scene_id

    @callback
    def delete_scene(self, scene_id: str) -> None:
        """Forget a saved scene."""
        if scene_id not in self.scenes:
            raise LayoutError([f"no saved scene called `{scene_id}`"])
        del self.scenes[scene_id]
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_SCENES_CHANGED)
        async_dispatcher_send(self.hass, SIGNAL_CHANGED, "scenes")

    @callback
    def set_plan(
        self, floor: str, *, new_file: bool = False, **fields: Any
    ) -> dict[str, Any]:
        """Say where a floor's plan image sits, or that it has a new file."""
        plan = {**DEFAULT_PLAN, "version": 0, **self.plans.get(floor, {})}
        if new_file:
            # A new picture starts where the old one was, and browsers must
            # fetch it again.
            plan["version"] += 1
        plan.update(fields)
        if "kind" not in plan:
            raise LayoutError([f"floor `{floor}` has no plan image"])
        self.plans[floor] = plan
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_CHANGED, "plans")
        return plan

    @callback
    def remove_plan(self, floor: str) -> None:
        """Forget a floor's plan image. Its file is deleted by the caller."""
        if self.plans.pop(floor, None) is not None:
            self._save()
            async_dispatcher_send(self.hass, SIGNAL_CHANGED, "plans")

    async def async_flush(self) -> None:
        """Write now, for unloading."""
        await self._store.async_save(self._data())

    async def async_remove(self) -> None:
        """Delete everything kept, when the integration is removed."""
        await self._store.async_remove()
        await self.hass.async_add_executor_job(delete_all, self.hass)
