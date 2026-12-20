"""Simulated lights for the example house.

These exist only when "Add the example house" was chosen during setup. They
are ordinary Home Assistant lights that remember what they were told, so the
example layout and scenes can be tried, and the tests run, with no hardware.
Lightstage controls real lights through Home Assistant's own light actions
and has no light entities of its own for them.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.light import (
    ATTR_BRIGHTNESS,
    ATTR_COLOR_TEMP_KELVIN,
    ATTR_HS_COLOR,
    ColorMode,
    LightEntity,
    LightEntityFeature,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import CONF_EXAMPLE_HOUSE, DOMAIN
from .example import EXAMPLE_LIGHTS

_MODES = {
    "colour": {ColorMode.HS, ColorMode.COLOR_TEMP},
    "white": {ColorMode.COLOR_TEMP},
    "dim": {ColorMode.BRIGHTNESS},
}


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Create the example house's lights, if it was asked for."""
    if not entry.data.get(CONF_EXAMPLE_HOUSE):
        return
    lights: dict[str, SimulatedLight] = {}
    for entity_id, spec in EXAMPLE_LIGHTS.items():
        if "members" not in spec:
            lights[entity_id] = SimulatedLight(entity_id, spec["name"], spec["kind"])
    groups = [
        SimulatedGroup(entity_id, spec["name"], [lights[m] for m in spec["members"]])
        for entity_id, spec in EXAMPLE_LIGHTS.items()
        if "members" in spec
    ]
    hass.data.setdefault(DOMAIN, {})["simulated"] = {
        **lights,
        **{group.entity_id: group for group in groups},
    }
    async_add_entities([*lights.values(), *groups])


class SimulatedLight(LightEntity):
    """A light that is only a memory of what it was last told."""

    _attr_should_poll = False
    _attr_supported_features = LightEntityFeature.TRANSITION
    _attr_min_color_temp_kelvin = 2000
    _attr_max_color_temp_kelvin = 6500

    def __init__(self, entity_id: str, name: str, kind: str) -> None:
        self.entity_id = entity_id
        self._attr_unique_id = entity_id
        self._attr_name = name
        self._attr_supported_color_modes = _MODES[kind]
        self._attr_color_mode = (
            ColorMode.BRIGHTNESS if kind == "dim" else ColorMode.COLOR_TEMP
        )
        self._attr_is_on = False
        self._attr_brightness = 255
        self._attr_color_temp_kelvin = None if kind == "dim" else 2700
        self._attr_hs_color = None
        # For tests: how many of the next commands this light will not answer,
        # as a bulb on a busy radio network sometimes does not.
        self.fail_next = 0
        self.commands: list[dict[str, Any]] = []

    def _command(self, command: dict[str, Any]) -> None:
        self.commands.append(command)
        if self.fail_next > 0:
            self.fail_next -= 1
            raise HomeAssistantError(f"{self.entity_id} did not answer")

    def apply(self, **kwargs: Any) -> None:
        """Take on what a turn-on command says."""
        modes = self._attr_supported_color_modes or set()
        self._attr_is_on = True
        if ATTR_BRIGHTNESS in kwargs:
            self._attr_brightness = kwargs[ATTR_BRIGHTNESS]
        if ATTR_HS_COLOR in kwargs and ColorMode.HS in modes:
            self._attr_hs_color = tuple(kwargs[ATTR_HS_COLOR])
            self._attr_color_temp_kelvin = None
            self._attr_color_mode = ColorMode.HS
        if ATTR_COLOR_TEMP_KELVIN in kwargs and ColorMode.COLOR_TEMP in modes:
            self._attr_color_temp_kelvin = kwargs[ATTR_COLOR_TEMP_KELVIN]
            self._attr_hs_color = None
            self._attr_color_mode = ColorMode.COLOR_TEMP

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn on, as told."""
        self._command({"on": True, **kwargs})
        self.apply(**kwargs)
        self.async_write_ha_state()

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn off."""
        self._command({"on": False, **kwargs})
        self._attr_is_on = False
        self.async_write_ha_state()


class SimulatedGroup(SimulatedLight):
    """A light that switches several others, as a fixture's own entity does."""

    def __init__(
        self, entity_id: str, name: str, members: list[SimulatedLight]
    ) -> None:
        super().__init__(entity_id, name, "colour")
        self._members = members

    @property
    def is_on(self) -> bool:
        """On while any of its lights is on."""
        return any(member.is_on for member in self._members)

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn every member on, as told."""
        self._command({"on": True, **kwargs})
        self.apply(**kwargs)
        for member in self._members:
            member.apply(**kwargs)
            member.async_write_ha_state()
        self.async_write_ha_state()

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn every member off."""
        self._command({"on": False, **kwargs})
        for member in self._members:
            member._attr_is_on = False
            member.async_write_ha_state()
        self.async_write_ha_state()
