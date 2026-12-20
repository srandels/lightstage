"""Shared fixtures: a Home Assistant with Lightstage and the example house."""

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.lightstage.const import CONF_EXAMPLE_HOUSE, DOMAIN


@pytest.fixture
async def entry(hass):
    """Lightstage set up with the example house and its simulated lights."""
    config_entry = MockConfigEntry(
        domain=DOMAIN, title="Lightstage", data={CONF_EXAMPLE_HOUSE: True}
    )
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    return config_entry


@pytest.fixture
def home(entry):
    """The set-up home."""
    return entry.runtime_data.home


@pytest.fixture
def sim(hass, entry):
    """The simulated lights, by entity ID."""
    return hass.data[DOMAIN]["simulated"]
