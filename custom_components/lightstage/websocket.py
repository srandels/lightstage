"""What the panel talks to: the same operations, over Home Assistant's websocket.

The panel has no logic of its own. It calls the operations that back the
actions and the agent tools, and it listens for changes so that what an agent
or another person does shows up on the plan as it happens.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
import yaml
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .compiler import Paint
from .const import DOMAIN, SIGNAL_CHANGED
from .drawing import paint_fill
from .layout import LayoutError
from .operations import BY_NAME, LightstageError, _scene, async_run, compile_for


@callback
def async_setup_websocket(hass: HomeAssistant) -> None:
    """Register the panel's commands. All are for administrators."""
    websocket_api.async_register_command(hass, ws_home)
    websocket_api.async_register_command(hass, ws_run)
    websocket_api.async_register_command(hass, ws_preview)
    websocket_api.async_register_command(hass, ws_scene_text)
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_set_plan)


def _words(paint: Paint) -> str:
    """A paint as a person would say it: `indigo, 45%`."""
    if not paint.brightness:
        return "off"
    percent = paint.brightness / 255 * 100
    level = f"{percent:.0f}%" if percent >= 1 else f"{paint.brightness} of 255"
    if paint.name:
        colour = paint.name.replace("_", " ")
    elif paint.kelvin is not None:
        colour = f"white, {paint.kelvin} K"
    elif paint.hs is not None:
        colour = f"hue {paint.hs[0]:.0f}, saturation {paint.hs[1]:.0f}"
    else:
        colour = "on"
    return f"{colour}, {level}"


def _runtime(hass: HomeAssistant, connection, msg: dict[str, Any]):
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        connection.send_error(msg["id"], "not_set_up", "Lightstage is not set up.")
        return None
    return entries[0].runtime_data


@websocket_api.websocket_command({vol.Required("type"): "lightstage/home"})
@websocket_api.require_admin
@callback
def ws_home(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Everything the panel draws: the layout, its spots, scenes and status."""
    rt = _runtime(hass, connection, msg)
    if rt is None:
        return
    layout = rt.home.layout
    connection.send_result(
        msg["id"],
        {
            "layout": rt.home.layout_doc,
            "spots": [
                {**spot.as_dict(), "estimated": spot.estimated} for spot in layout.spots
            ],
            "scenes": [
                {
                    "scene_id": scene_id,
                    "name": scene.get("name") or scene_id,
                    "description": scene.get("description"),
                    "moves": bool(scene.get("step")),
                }
                for scene_id, scene in sorted(rt.home.scenes.items())
            ],
            "palette": rt.home.palette,
            "plans": rt.home.plans,
            "status": rt.player.status(),
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lightstage/run",
        vol.Required("operation"): vol.In(sorted(BY_NAME)),
        vol.Optional("data", default=dict): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_run(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Run one operation, checked the same way as its action."""
    rt = _runtime(hass, connection, msg)
    if rt is None:
        return
    try:
        data = BY_NAME[msg["operation"]].schema()(msg["data"])
    except vol.Invalid as error:
        connection.send_error(msg["id"], "invalid_format", str(error))
        return
    try:
        result = await async_run(rt, msg["operation"], data)
    except LightstageError as error:
        connection.send_error(msg["id"], "refused", str(error))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lightstage/preview",
        vol.Required("scene"): vol.Any(dict, str),
    }
)
@websocket_api.require_admin
@callback
def ws_preview(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Check a scene and give its frames ready to draw. Touches no light.

    The frames come from the same compiler the player uses, with each paint's
    drawing colour worked out here, so the panel computes nothing.
    """
    rt = _runtime(hass, connection, msg)
    if rt is None:
        return
    try:
        compiled = compile_for(rt, _scene(rt, msg["scene"]))
    except LightstageError as error:
        connection.send_error(msg["id"], "refused", str(error))
        return
    steps = [
        {
            compiled.labels.get(entity, entity): {
                "fill": paint_fill(paint.as_dict()),
                "on": bool(paint.brightness),
                "text": _words(paint),
            }
            for entity, paint in frame.items()
        }
        for frame in compiled.frames
    ]
    connection.send_result(
        msg["id"],
        {"report": compiled.report(), "steps": steps, "fade": compiled.fade},
    )


@websocket_api.websocket_command(
    {vol.Required("type"): "lightstage/scene_text", vol.Required("scene_id"): str}
)
@websocket_api.require_admin
@callback
def ws_scene_text(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """A saved scene as YAML text, for a person to read and edit."""
    rt = _runtime(hass, connection, msg)
    if rt is None:
        return
    scene = rt.home.scenes.get(msg["scene_id"])
    if scene is None:
        connection.send_error(
            msg["id"], "refused", f"no saved scene called `{msg['scene_id']}`"
        )
        return
    text = yaml.safe_dump(scene, sort_keys=False, allow_unicode=True)
    connection.send_result(msg["id"], {"scene_id": msg["scene_id"], "text": text})


@websocket_api.websocket_command({vol.Required("type"): "lightstage/subscribe"})
@websocket_api.require_admin
@callback
def ws_subscribe(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Say when the layout, scenes, palette, plan images or player change."""

    @callback
    def forward(what: str) -> None:
        connection.send_message(
            websocket_api.event_message(msg["id"], {"changed": what})
        )

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(
        hass, SIGNAL_CHANGED, forward
    )
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lightstage/set_plan",
        vol.Required("floor"): vol.Match(r"^[a-z0-9_]+$"),
        vol.Optional("x"): vol.Coerce(float),
        vol.Optional("y"): vol.Coerce(float),
        vol.Optional("metres_per_pixel"): vol.All(
            vol.Coerce(float), vol.Range(min=0.00001, max=10)
        ),
        vol.Optional("opacity"): vol.All(vol.Coerce(float), vol.Range(min=0, max=1)),
    }
)
@websocket_api.require_admin
@callback
def ws_set_plan(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Say where a floor's plan image sits and how big a pixel of it is."""
    rt = _runtime(hass, connection, msg)
    if rt is None:
        return
    fields = {k: msg[k] for k in ("x", "y", "metres_per_pixel", "opacity") if k in msg}
    try:
        plan = rt.home.set_plan(msg["floor"], **fields)
    except LayoutError as error:
        connection.send_error(msg["id"], "refused", "; ".join(error.problems))
        return
    connection.send_result(msg["id"], plan)
