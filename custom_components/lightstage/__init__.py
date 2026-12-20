"""Lightstage: light scenes for Home Assistant that know where the lights are."""

from __future__ import annotations

from dataclasses import dataclass

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import llm
from homeassistant.helpers.typing import ConfigType

from .const import (
    CONF_COMMANDS_PER_SECOND,
    CONF_EXAMPLE_HOUSE,
    DEFAULT_COMMANDS_PER_SECOND,
    DOMAIN,
)
from .example import EXAMPLE_LAYOUT, EXAMPLE_SCENES
from .panel import async_register_panel, async_remove_panel, async_serve_panel
from .player import Player
from .services import async_setup_services
from .store import Home
from .websocket import async_setup_websocket

# The simulated lights come first, so that scenes find them when they load.
PLATFORMS: list[Platform] = [Platform.LIGHT, Platform.SCENE]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


@dataclass
class Runtime:
    """What a set-up Lightstage holds while it runs."""

    hass: HomeAssistant
    home: Home
    player: Player


type LightstageConfigEntry = ConfigEntry[Runtime]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the actions and what the panel talks to.

    They answer once Lightstage is set up.
    """
    async_setup_services(hass)
    async_setup_websocket(hass)
    await async_serve_panel(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: LightstageConfigEntry) -> bool:
    """Load the home and start. Nothing here touches a light."""
    from .llm_api import LightstageAPI

    home = Home(hass)
    await home.async_load()
    if entry.data.get(CONF_EXAMPLE_HOUSE) and home.is_empty:
        home.set_layout(EXAMPLE_LAYOUT)
        for scene_id, scene in EXAMPLE_SCENES.items():
            home.save_scene(scene, scene_id)
    player = Player(
        hass,
        entry,
        float(entry.options.get(CONF_COMMANDS_PER_SECOND, DEFAULT_COMMANDS_PER_SECOND)),
    )
    entry.runtime_data = Runtime(hass=hass, home=home, player=player)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(
        llm.async_register_api(hass, LightstageAPI(hass, entry.runtime_data))
    )
    entry.async_on_unload(entry.add_update_listener(_async_options_changed))
    await async_register_panel(hass)
    entry.async_on_unload(lambda: async_remove_panel(hass))
    return True


async def _async_options_changed(
    hass: HomeAssistant, entry: LightstageConfigEntry
) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: LightstageConfigEntry) -> bool:
    """Stop, and write what is kept. The lights are left as they are."""
    await entry.runtime_data.player.async_shutdown()
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        await entry.runtime_data.home.async_flush()
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: LightstageConfigEntry) -> None:
    """Delete the stored layout when Lightstage is removed.

    A layout is a floor plan: it should not outlive the thing that made it.
    """
    await Home(hass).async_remove()
