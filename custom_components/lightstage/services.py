"""The Lightstage actions: every operation, callable from Home Assistant."""

from __future__ import annotations

from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.service import async_register_admin_service

from .const import DOMAIN
from .operations import OPERATIONS, LightstageError, Operation, async_run


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register an action for each operation. For administrators only."""
    for operation in OPERATIONS:
        async_register_admin_service(
            hass,
            DOMAIN,
            operation.name,
            _handler(hass, operation),
            schema=operation.schema(),
            supports_response=(
                SupportsResponse.ONLY
                if operation.read_only
                else SupportsResponse.OPTIONAL
            ),
        )


def _handler(hass: HomeAssistant, operation: Operation):
    async def handle(call: ServiceCall) -> ServiceResponse:
        entries = hass.config_entries.async_loaded_entries(DOMAIN)
        if not entries:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="not_set_up"
            )
        try:
            result = await async_run(
                entries[0].runtime_data, operation.name, dict(call.data)
            )
        except LightstageError as error:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="refused",
                translation_placeholders={"reason": str(error)},
            ) from error
        return result if call.return_response else None

    return handle
