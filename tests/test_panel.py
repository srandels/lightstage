"""The panel's side of the integration: the sidebar entry and its websocket."""

import pytest
from homeassistant.components.frontend import DATA_PANELS

from custom_components.lightstage.const import (
    DOMAIN,
    PANEL_FILE,
    PANEL_URL_PATH,
    STATIC_URL,
)


@pytest.fixture
async def ws(hass, entry, hass_ws_client):
    """A websocket client signed in as an administrator."""
    client = await hass_ws_client(hass)
    number = 0

    async def call(kind: str, **fields):
        nonlocal number
        number += 1
        await client.send_json({"id": number, "type": f"lightstage/{kind}", **fields})
        while True:
            answer = await client.receive_json()
            if answer["type"] == "result" and answer["id"] == number:
                return answer

    call.client = client
    return call


async def test_the_panel_is_in_the_sidebar_for_administrators(hass, entry):
    panel = hass.data[DATA_PANELS][PANEL_URL_PATH]
    assert panel.require_admin
    assert panel.sidebar_title == "Lightstage"
    module = panel.config["_panel_custom"]["module_url"]
    assert module.startswith(f"{STATIC_URL}/{PANEL_FILE}?v=")

    assert await hass.config_entries.async_unload(entry.entry_id)
    assert PANEL_URL_PATH not in hass.data[DATA_PANELS]
    # Loading again puts it back; nothing is registered twice.
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert PANEL_URL_PATH in hass.data[DATA_PANELS]


async def test_the_panel_file_is_served(hass, entry, hass_client):
    client = await hass_client()
    response = await client.get(f"{STATIC_URL}/{PANEL_FILE}")
    assert response.status == 200
    assert "lightstage-panel" in await response.text()


async def test_home_gives_what_the_panel_draws(ws):
    answer = await ws("home")
    assert answer["success"]
    home = answer["result"]
    assert [floor["id"] for floor in home["layout"]["floors"]] == ["ground", "upper"]
    labels = [spot["label"] for spot in home["spots"]]
    assert "chandelier/1" in labels and len(labels) == 23
    assert all("estimated" in spot for spot in home["spots"])
    assert {scene["scene_id"] for scene in home["scenes"]} == {
        "evening",
        "carousel",
        "night",
    }
    assert home["status"]["playing"] is None
    assert "crimson" in home["palette"]


async def test_run_is_an_operation_checked_like_its_action(ws, home):
    answer = await ws("run", operation="describe_room", data={"room": "living"})
    assert answer["success"] and "chandelier" in answer["result"]["description"]

    refused = await ws("run", operation="describe_room", data={"room": "cellar"})
    assert not refused["success"] and refused["error"]["code"] == "refused"
    assert "cellar" in refused["error"]["message"]

    wrong = await ws("run", operation="set_anchor", data={"anchor": "Not An ID"})
    assert not wrong["success"] and wrong["error"]["code"] == "invalid_format"

    unknown = await ws("run", operation="format_disk")
    assert not unknown["success"]

    moved = await ws(
        "run", operation="set_anchor", data={"anchor": "sofa", "at": [1.0, 3.0]}
    )
    assert moved["success"]
    assert home.layout.anchors["sofa"]["at"] == [1.0, 3.0]


async def test_preview_gives_frames_to_draw_and_touches_no_light(ws, sim):
    answer = await ws("preview", scene="carousel")
    assert answer["success"]
    preview = answer["result"]
    assert preview["report"]["ok"] and preview["report"]["moves"]
    assert len(preview["steps"]) == preview["report"]["steps"] > 1
    first = preview["steps"][0]["chandelier/1"]
    assert first["fill"].startswith("#") and len(first["fill"]) == 7
    assert first["on"] and first["text"] == "indigo, 45%"
    assert preview["steps"][0]["chandelier/2"]["text"] == "crimson, 30%"
    assert preview["steps"][0] != preview["steps"][1]
    assert all(not light.commands for light in sim.values())

    # A scene as text that has not been saved, with a problem in it.
    broken = await ws("preview", scene="name: X\nlayers:\n  - colour: nope\n")
    assert broken["success"] and not broken["result"]["report"]["ok"]
    assert broken["result"]["report"]["problems"]

    refused = await ws("preview", scene="no_such_scene")
    assert refused["error"]["code"] == "refused"


async def test_scene_text_is_yaml_that_previews_the_same(ws):
    answer = await ws("scene_text", scene_id="carousel")
    text = answer["result"]["text"]
    assert text.startswith("version: 1\nname: Carousel\n")
    again = await ws("preview", scene=text)
    saved = await ws("preview", scene="carousel")
    assert again["result"]["steps"] == saved["result"]["steps"]

    missing = await ws("scene_text", scene_id="nope")
    assert missing["error"]["code"] == "refused"


async def test_subscribers_hear_what_changed(hass, ws):
    assert (await ws("subscribe"))["success"]
    subscription = 1

    async def heard() -> str:
        message = await ws.client.receive_json()
        assert message["type"] == "event" and message["id"] == subscription
        return message["event"]["changed"]

    await hass.services.async_call(
        DOMAIN, "set_anchor", {"anchor": "sofa", "at": [1.2, 3.0]}, blocking=True
    )
    assert await heard() == "layout"
    await hass.services.async_call(
        DOMAIN, "set_colour", {"name": "moss", "hs": [110, 60]}, blocking=True
    )
    assert await heard() == "palette"
    await hass.services.async_call(
        DOMAIN, "play_scene", {"scene": "night"}, blocking=True
    )
    assert await heard() == "player"
    await hass.services.async_call(DOMAIN, "stop", {}, blocking=True)
    assert await heard() == "player"
    await hass.services.async_call(
        DOMAIN, "delete_scene", {"scene_id": "night"}, blocking=True
    )
    assert await heard() == "scenes"


async def test_the_websocket_is_for_administrators(
    hass, entry, hass_ws_client, hass_read_only_access_token
):
    client = await hass_ws_client(hass, hass_read_only_access_token)
    for number, kind in enumerate(("home", "subscribe"), start=1):
        await client.send_json({"id": number, "type": f"lightstage/{kind}"})
        answer = await client.receive_json()
        assert not answer["success"] and answer["error"]["code"] == "unauthorized"


def test_a_paint_in_words():
    from custom_components.lightstage.compiler import Paint
    from custom_components.lightstage.websocket import _words

    assert _words(Paint(0)) == "off"
    assert _words(Paint(128, hs=(0, 100), name="warm_red")) == "warm red, 50%"
    assert _words(Paint(2, kelvin=2200)) == "white, 2200 K, 2 of 255"
    assert _words(Paint(255, hs=(240.0, 80.0))) == "hue 240, saturation 80, 100%"
    assert _words(Paint(64)) == "on, 25%"
