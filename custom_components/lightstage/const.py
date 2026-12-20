"""Names shared across the integration."""

from typing import Final

DOMAIN: Final = "lightstage"

CONF_EXAMPLE_HOUSE: Final = "example_house"
CONF_COMMANDS_PER_SECOND: Final = "commands_per_second"

DEFAULT_COMMANDS_PER_SECOND: Final = 4.0

STORAGE_KEY: Final = DOMAIN
STORAGE_VERSION: Final = 1
STORAGE_MINOR_VERSION: Final = 1

SIGNAL_SCENES_CHANGED: Final = f"{DOMAIN}_scenes_changed"
# Sent with what changed: "layout", "scenes", "palette" or "player".
SIGNAL_CHANGED: Final = f"{DOMAIN}_changed"

PANEL_URL_PATH: Final = "lightstage"
PANEL_ELEMENT: Final = "lightstage-panel"
PANEL_FILE: Final = "lightstage-panel.js"
STATIC_URL: Final = "/lightstage_static"
