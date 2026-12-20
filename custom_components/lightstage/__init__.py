"""Lightstage: light scenes for Home Assistant that know where the lights are."""

from __future__ import annotations

from dataclasses import dataclass

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

from .const import CONF_EXAMPLE_HOUSE
from .example import EXAMPLE_LAYOUT, EXAMPLE_SCENES
from .store import Home

PLATFORMS: list[Platform] = [Platform.LIGHT]


@dataclass
class Runtime:
    """What a set-up Lightstage holds while it runs."""

    home: Home


type LightstageConfigEntry = ConfigEntry[Runtime]


async def async_setup_entry(hass: HomeAssistant, entry: LightstageConfigEntry) -> bool:
    """Load the home and start."""
    home = Home(hass)
    await home.async_load()
    if entry.data.get(CONF_EXAMPLE_HOUSE) and home.is_empty:
        home.set_layout(EXAMPLE_LAYOUT)
        for scene_id, scene in EXAMPLE_SCENES.items():
            home.save_scene(scene, scene_id)
    entry.runtime_data = Runtime(home=home)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_options_changed))
    return True


async def _async_options_changed(
    hass: HomeAssistant, entry: LightstageConfigEntry
) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: LightstageConfigEntry) -> bool:
    """Stop, and write what is kept."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        await entry.runtime_data.home.async_flush()
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: LightstageConfigEntry) -> None:
    """Delete the stored layout when Lightstage is removed.

    A layout is a floor plan: it should not outlive the thing that made it.
    """
    await Home(hass).async_remove()
