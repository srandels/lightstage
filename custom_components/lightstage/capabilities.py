"""What each light can do, read from Home Assistant. Never typed by hand."""

from __future__ import annotations

from collections.abc import Iterable

from homeassistant.components.light import (
    ATTR_MAX_COLOR_TEMP_KELVIN,
    ATTR_MIN_COLOR_TEMP_KELVIN,
    ATTR_SUPPORTED_COLOR_MODES,
    ColorMode,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .compiler import Caps

_COLOUR_MODES = {
    ColorMode.HS,
    ColorMode.XY,
    ColorMode.RGB,
    ColorMode.RGBW,
    ColorMode.RGBWW,
}
_NOT_DIMMABLE = {ColorMode.ONOFF, ColorMode.UNKNOWN}


def read_caps(hass: HomeAssistant, entities: Iterable[str]) -> dict[str, Caps]:
    """Capabilities of the lights Home Assistant knows.

    A light with no state (not loaded yet, or gone) is left out: the compiler
    then assumes nothing about it and the player finds out when it plays.
    The network is the integration the light comes from, so that each radio
    network gets its own command budget.
    """
    registry = er.async_get(hass)
    out: dict[str, Caps] = {}
    for entity_id in entities:
        state = hass.states.get(entity_id)
        if state is None:
            continue
        modes = {str(m) for m in state.attributes.get(ATTR_SUPPORTED_COLOR_MODES) or []}
        if not modes:
            continue
        entry = registry.async_get(entity_id)
        out[entity_id] = Caps(
            colour=bool(modes & _COLOUR_MODES),
            white=ColorMode.COLOR_TEMP in modes,
            dim=bool(modes - _NOT_DIMMABLE),
            min_kelvin=int(state.attributes.get(ATTR_MIN_COLOR_TEMP_KELVIN) or 2000),
            max_kelvin=int(state.attributes.get(ATTR_MAX_COLOR_TEMP_KELVIN) or 6500),
            network=entry.platform if entry else "lights",
        )
    return out
