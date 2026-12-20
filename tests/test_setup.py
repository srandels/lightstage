"""Setting up: the config flow, the store, and the example house's lights."""

import copy

import pytest
from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant.common import MockConfigEntry

from custom_components.lightstage.const import (
    CONF_COMMANDS_PER_SECOND,
    CONF_EXAMPLE_HOUSE,
    DOMAIN,
    STORAGE_KEY,
)
from custom_components.lightstage.example import EXAMPLE_LAYOUT, EXAMPLE_LIGHTS
from custom_components.lightstage.layout import LayoutError
from custom_components.lightstage.palette import STARTER_PALETTE
from custom_components.lightstage.store import Home, scene_id_from


async def test_config_flow_with_the_example_house(hass):
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    assert result["type"] is FlowResultType.FORM and result["step_id"] == "user"
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_EXAMPLE_HOUSE: True}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"] == {CONF_EXAMPLE_HOUSE: True}
    await hass.async_block_till_done()
    assert hass.states.get("light.example_chandelier_1").state == "off"

    # One layout for the home: a second entry is refused.
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "single_instance_allowed"


async def test_a_real_home_starts_empty(hass):
    entry = MockConfigEntry(domain=DOMAIN, data={CONF_EXAMPLE_HOUSE: False})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    home = entry.runtime_data.home
    assert home.is_empty and home.layout_doc == {"version": 1, "floors": []}
    assert home.palette == STARTER_PALETTE
    assert hass.states.async_entity_ids("light") == []


async def test_example_house_loads_with_its_lights(hass, entry, home):
    assert home.layout_doc == EXAMPLE_LAYOUT
    assert sorted(home.scenes) == ["carousel", "evening", "night"]
    assert set(hass.states.async_entity_ids("light")) == set(EXAMPLE_LIGHTS)
    can = hass.states.get("light.example_living_can_1")
    assert can.attributes["supported_color_modes"] == ["color_temp"]
    assert hass.states.get("light.example_hall_light").attributes[
        "supported_color_modes"
    ] == ["brightness"]


async def test_simulated_lights_do_as_told(hass, entry, sim):
    await hass.services.async_call(
        "light",
        "turn_on",
        {
            "entity_id": "light.example_tv_strip",
            "brightness": 40,
            "hs_color": [200, 80],
        },
        blocking=True,
    )
    state = hass.states.get("light.example_tv_strip")
    assert state.state == "on"
    assert state.attributes["brightness"] == 40
    assert state.attributes["hs_color"] == (200.0, 80.0)
    # The group switches its members.
    await hass.services.async_call(
        "light",
        "turn_on",
        {"entity_id": "light.example_chandelier", "color_temp_kelvin": 2200},
        blocking=True,
    )
    assert hass.states.get("light.example_chandelier_4").state == "on"
    assert (
        hass.states.get("light.example_chandelier_4").attributes["color_temp_kelvin"]
        == 2200
    )
    assert hass.states.get("light.example_chandelier").state == "on"
    await hass.services.async_call(
        "light", "turn_off", {"entity_id": "light.example_chandelier"}, blocking=True
    )
    assert hass.states.get("light.example_chandelier_4").state == "off"
    assert sim["light.example_chandelier"].commands[-1] == {"on": False}


async def test_what_is_kept_survives_a_restart(hass, entry, home, hass_storage):
    changed = copy.deepcopy(EXAMPLE_LAYOUT)
    changed["floors"][0]["anchors"].append({"id": "piano", "at": [3.0, 3.8]})
    home.set_layout(changed)
    home.set_colour("mauve", {"hs": [290, 40]})
    home.save_scene({"name": "Late Night!", "layers": []})
    home.delete_scene("carousel")
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    stored = hass_storage[STORAGE_KEY]
    assert stored["version"] == 1 and stored["minor_version"] == 1
    assert "piano" in str(stored["data"]["layout"])

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    again = entry.runtime_data.home
    assert again is not home
    assert "piano" in again.layout.anchors
    assert again.palette["mauve"] == {"hs": [290, 40]}
    assert sorted(again.scenes) == ["evening", "late_night", "night"]


async def test_an_unsound_layout_or_colour_is_refused(hass, entry, home):
    with pytest.raises(LayoutError, match="`floors` must be a list"):
        home.set_layout({"version": 1, "floors": "none"})
    with pytest.raises(LayoutError, match="newer than this Lightstage"):
        home.set_layout({"version": 7, "floors": []})
    with pytest.raises(LayoutError, match="`hs` is"):
        home.set_colour("mauve", {"hs": [900, 40]})
    with pytest.raises(LayoutError, match="a colour name is"):
        home.set_colour("Mauve!", {"hs": [290, 40]})
    with pytest.raises(LayoutError, match="no saved scene"):
        home.delete_scene("nope")
    assert home.layout_doc == EXAMPLE_LAYOUT
    home.set_colour("amber", None)
    assert "amber" not in home.palette


async def test_stored_layout_goes_through_migration(hass, hass_storage):
    """An older file is brought up to date on load; a newer one is not guessed at."""
    hass_storage[STORAGE_KEY] = {
        "version": 1,
        "minor_version": 0,
        "key": STORAGE_KEY,
        "data": {"layout": copy.deepcopy(EXAMPLE_LAYOUT), "scenes": {}},
    }
    home = Home(hass)
    await home.async_load()
    assert home.layout_doc == EXAMPLE_LAYOUT

    hass_storage[STORAGE_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": STORAGE_KEY,
        "data": {"layout": {"version": 9, "floors": []}},
    }
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_ERROR


async def test_options_reload_and_removal_deletes_the_plan(
    hass, entry, home, hass_storage
):
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {CONF_COMMANDS_PER_SECOND: 2}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options == {CONF_COMMANDS_PER_SECOND: 2}
    assert entry.runtime_data.home is not home  # reloaded

    assert STORAGE_KEY in hass_storage
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert STORAGE_KEY not in hass_storage


def test_scene_ids():
    assert scene_id_from("Late Night!") == "late_night"
    assert scene_id_from("  ") == "scene"
