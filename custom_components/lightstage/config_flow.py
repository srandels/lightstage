"""Setting Lightstage up: one entry for the home."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import (
    CONF_COMMANDS_PER_SECOND,
    CONF_EXAMPLE_HOUSE,
    DEFAULT_COMMANDS_PER_SECOND,
    DOMAIN,
)

_RATE = selector.NumberSelector(
    selector.NumberSelectorConfig(
        min=0.5, max=20, step=0.5, mode=selector.NumberSelectorMode.BOX
    )
)


class LightstageConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add Lightstage. There is nothing to connect to, so one step."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask whether to start with the example house."""
        if user_input is not None:
            return self.async_create_entry(title="Lightstage", data=user_input)
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {vol.Required(CONF_EXAMPLE_HOUSE, default=False): bool}
            ),
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """The options a home can change later."""
        return LightstageOptionsFlow()


class LightstageOptionsFlow(OptionsFlow):
    """How fast lights may be commanded."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for the command budget."""
        if user_input is not None:
            return self.async_create_entry(data=user_input)
        current = self.config_entry.options.get(
            CONF_COMMANDS_PER_SECOND, DEFAULT_COMMANDS_PER_SECOND
        )
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema(
                {vol.Required(CONF_COMMANDS_PER_SECOND, default=current): _RATE}
            ),
        )
