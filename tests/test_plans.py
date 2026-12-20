"""Plan images: private pictures of a floor to trace rooms over."""

import aiohttp
import pytest

from custom_components.lightstage import plans
from custom_components.lightstage.plans import MAX_BYTES, image_kind

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 64
URL = "/api/lightstage/plan/{}"


def form(data: bytes, name: str = "plan.png") -> aiohttp.FormData:
    out = aiohttp.FormData()
    out.add_field("file", data, filename=name)
    return out


@pytest.fixture(autouse=True)
def folder(tmp_path, monkeypatch):
    """Keep the pictures in a scratch folder, not in the shared test config."""
    path = tmp_path / "plans"
    monkeypatch.setattr(plans, "plan_folder", lambda hass: path)
    return path


def plan_folder(hass):
    return plans.plan_folder(hass)


@pytest.fixture
async def client(hass, entry, hass_client):
    return await hass_client()


def test_only_pictures_that_cannot_carry_scripts():
    assert image_kind(PNG) == "png"
    assert image_kind(JPEG) == "jpg"
    assert image_kind(b"RIFF\x00\x00\x00\x00WEBPVP8 ") == "webp"
    assert image_kind(b"<svg xmlns='http://www.w3.org/2000/svg'/>") is None
    assert image_kind(b"") is None


async def test_upload_place_fetch_and_delete(hass, client, home):
    response = await client.post(URL.format("ground"), data=form(PNG))
    assert response.status == 200
    plan = await response.json()
    assert plan["kind"] == "png" and plan["version"] == 1
    assert plan["metres_per_pixel"] == 0.01 and plan["x"] == 0
    assert (plan_folder(hass) / "ground.png").read_bytes() == PNG

    fetched = await client.get(URL.format("ground"))
    assert fetched.status == 200 and await fetched.read() == PNG
    assert "no-store" in fetched.headers["Cache-Control"]

    home.set_plan("ground", x=-1.5, metres_per_pixel=0.02)
    # A new picture keeps the placement, and gets a new version to fetch.
    again = await (await client.post(URL.format("ground"), data=form(JPEG))).json()
    assert again["kind"] == "jpg" and again["version"] == 2
    assert again["x"] == -1.5 and again["metres_per_pixel"] == 0.02
    assert [p.name for p in plan_folder(hass).iterdir()] == ["ground.jpg"]

    gone = await client.delete(URL.format("ground"))
    assert gone.status == 200 and home.plans == {}
    assert list(plan_folder(hass).iterdir()) == []
    assert (await client.get(URL.format("ground"))).status == 404


async def test_what_is_refused(hass, client, home):
    svg = b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"
    response = await client.post(URL.format("ground"), data=form(svg, "plan.svg"))
    assert response.status == 400
    assert "PNG, JPEG or WebP" in (await response.json())["message"]

    assert (await client.post(URL.format("Up Stairs"), data=form(PNG))).status == 400
    # A path can never leave the folder: the ID is letters, digits and _.
    assert (await client.post(URL.format("..%2Fx"), data=form(PNG))).status in (
        400,
        404,
    )

    big = PNG + b"\x00" * MAX_BYTES
    assert (await client.post(URL.format("ground"), data=form(big))).status == 413
    assert home.plans == {} and not plan_folder(hass).exists()


async def test_plan_images_are_for_administrators(
    hass, entry, hass_client, hass_read_only_access_token
):
    client = await hass_client(hass_read_only_access_token)
    assert (await client.post(URL.format("ground"), data=form(PNG))).status == 401
    assert (await client.get(URL.format("ground"))).status == 401


async def test_placing_over_the_websocket(hass, client, home, hass_ws_client):
    ws = await hass_ws_client(hass)
    await ws.send_json(
        {"id": 1, "type": "lightstage/set_plan", "floor": "ground", "x": 1}
    )
    refused = await ws.receive_json()
    assert not refused["success"] and "no plan image" in refused["error"]["message"]

    await client.post(URL.format("ground"), data=form(PNG))
    await ws.send_json({"id": 2, "type": "lightstage/subscribe"})
    assert (await ws.receive_json())["success"]
    await ws.send_json(
        {
            "id": 3,
            "type": "lightstage/set_plan",
            "floor": "ground",
            "x": -0.4,
            "y": 0.25,
            "metres_per_pixel": 0.0125,
            "opacity": 0.4,
        }
    )
    messages = [await ws.receive_json(), await ws.receive_json()]
    result = next(m for m in messages if m["type"] == "result")
    event = next(m for m in messages if m["type"] == "event")
    assert event["event"] == {"changed": "plans"}
    assert result["result"]["metres_per_pixel"] == 0.0125
    assert home.plans["ground"]["opacity"] == 0.4

    await ws.send_json({"id": 4, "type": "lightstage/home"})
    assert (await ws.receive_json())["result"]["plans"]["ground"]["x"] == -0.4

    await ws.send_json(
        {"id": 5, "type": "lightstage/set_plan", "floor": "ground", "opacity": 3}
    )
    assert not (await ws.receive_json())["success"]


async def test_plan_images_survive_a_restart_and_go_with_lightstage(
    hass, entry, client, home
):
    await client.post(URL.format("upper"), data=form(PNG))
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert entry.runtime_data.home.plans["upper"]["kind"] == "png"

    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert not plan_folder(hass).exists()
