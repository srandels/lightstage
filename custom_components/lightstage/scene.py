"""Saved Lightstage scenes as Home Assistant scene entities.

Turning one on plays it, so automations, voice assistants and other apps can
start a scene without knowing anything about Lightstage.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.scene import Scene
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import LightstageConfigEntry, Runtime
from .const import DOMAIN, SIGNAL_SCENES_CHANGED
from .operations import compile_for


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LightstageConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Make an entity for each saved scene, and keep them in step."""
    runtime = entry.runtime_data
    entities: dict[str, LightstageScene] = {}

    @callback
    def _sync() -> None:
        saved = runtime.home.scenes
        new = [
            LightstageScene(runtime, entry.entry_id, scene_id)
            for scene_id in saved
            if scene_id not in entities
        ]
        for entity in new:
            entities[entity.scene_id] = entity
        if new:
            async_add_entities(new)
        registry = er.async_get(hass)
        for scene_id in [s for s in entities if s not in saved]:
            entity = entities.pop(scene_id)
            if entity.entity_id and registry.async_get(entity.entity_id):
                registry.async_remove(entity.entity_id)
        for entity in entities.values():
            if entity.hass is not None:
                entity.async_write_ha_state()

    # Scenes deleted while Lightstage was not running leave no entity behind.
    registry = er.async_get(hass)
    for item in er.async_entries_for_config_entry(registry, entry.entry_id):
        if item.domain == "scene" and (
            item.unique_id.removeprefix(f"{entry.entry_id}_") not in runtime.home.scenes
        ):
            registry.async_remove(item.entity_id)

    _sync()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_SCENES_CHANGED, _sync))


class LightstageScene(Scene):
    """One saved scene."""

    _attr_should_poll = False

    def __init__(self, runtime: Runtime, entry_id: str, scene_id: str) -> None:
        self._runtime = runtime
        self.scene_id = scene_id
        self._attr_unique_id = f"{entry_id}_{scene_id}"

    @property
    def _scene(self) -> dict[str, Any]:
        return self._runtime.home.scenes.get(self.scene_id) or {}

    @property
    def name(self) -> str:
        """What people call the scene."""
        return str(self._scene.get("name") or self.scene_id)

    @property
    def icon(self) -> str:
        """The scene's own icon, if it names one."""
        return str(self._scene.get("icon") or "mdi:lightbulb-group")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """What the scene is, for dashboards and agents."""
        return {
            "scene_id": self.scene_id,
            "description": self._scene.get("description"),
            "moves": bool(self._scene.get("step")),
        }

    async def async_activate(self, **kwargs: Any) -> None:
        """Play the scene. Refused, with the reasons, if it no longer checks."""
        compiled = compile_for(self._runtime, self._scene)
        if not compiled.ok:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="refused",
                translation_placeholders={"reason": "; ".join(compiled.problems)},
            )
        await self._runtime.player.async_play(compiled)
