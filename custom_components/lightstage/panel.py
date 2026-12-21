"""The Lightstage panel: a sidebar entry for administrators.

The panel is one JavaScript file, built from `panel/` in the repository and
kept in `frontend/`, so that an install from the repository needs no build.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant, callback

from .camera_view import CameraVideoView
from .const import PANEL_ELEMENT, PANEL_FILE, PANEL_URL_PATH, STATIC_URL
from .plans import PlanImageView

_PANEL_PATH = Path(__file__).parent / "frontend" / PANEL_FILE


def _digest() -> str:
    return hashlib.sha256(_PANEL_PATH.read_bytes()).hexdigest()[:12]


async def async_serve_panel(hass: HomeAssistant) -> None:
    """Serve the panel's file and plan images. Done once, at start."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(f"{STATIC_URL}/{PANEL_FILE}", str(_PANEL_PATH), False)]
    )
    hass.http.register_view(PlanImageView())
    hass.http.register_view(CameraVideoView())


async def async_register_panel(hass: HomeAssistant) -> None:
    """Add Lightstage to the sidebar."""
    # The file's digest is in its address, so a browser never shows an old
    # panel after an update.
    digest = await hass.async_add_executor_job(_digest)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL_PATH,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title="Lightstage",
        sidebar_icon="mdi:lightbulb-group",
        module_url=f"{STATIC_URL}/{PANEL_FILE}?v={digest}",
        require_admin=True,
        config={},
    )


@callback
def async_remove_panel(hass: HomeAssistant) -> None:
    """Take Lightstage out of the sidebar."""
    frontend.async_remove_panel(hass, PANEL_URL_PATH, warn_if_unknown=False)
