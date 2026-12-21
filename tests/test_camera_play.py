"""Playing the pattern on lights, and reading a video given to the panel.

The video is made up here: soft discs of light on a dim room, encoded as a
real video file. No real video is used.
"""

from __future__ import annotations

import asyncio
import glob
import os
import tempfile

import aiohttp
import av
import numpy as np
import pytest
from homeassistant.exceptions import HomeAssistantError

from custom_components.lightstage.camera import make_pattern
from custom_components.lightstage.const import DOMAIN
from custom_components.lightstage.player import Timing
from custom_components.lightstage.video import read_video

URL = "/api/lightstage/camera"
CANS = [f"light.example_kitchen_can_{n}" for n in (1, 2, 3, 4)]


@pytest.fixture
def rt(entry):
    runtime = entry.runtime_data
    runtime.player.timing = Timing(
        settle=0.01, retry_pause=0.01, off_grace=0.05, first_fade=0
    )
    runtime.player.commands_per_second = 1000
    return runtime


@pytest.fixture
def act(hass, rt):
    async def call(action, /, **data):
        return await hass.services.async_call(
            DOMAIN, action, data, blocking=True, return_response=True
        )

    return call


def lit(sim):
    return [entity for entity in CANS if sim[entity].is_on]


# ---- Playing -----------------------------------------------------------------


async def test_the_player_steps_through_and_puts_the_lights_back(hass, rt, sim):
    await hass.services.async_call(
        "light", "turn_on", {"entity_id": CANS[0], "brightness": 77}, blocking=True
    )
    pattern = make_pattern(CANS, 0.25)
    steps = [pattern.on_at(index) for index in range(pattern.steps)]
    await rt.player.async_pattern("a pattern", steps, 0.25, delay=0.05)
    assert rt.player.playing
    seen = []
    for _ in range(600):
        await asyncio.sleep(0.01)
        if not rt.player.playing:
            break
        if not seen or seen[-1] != lit(sim):
            seen.append(lit(sim))
    await asyncio.sleep(0.1)  # the lights are put back just after it stops
    await hass.async_block_till_done()
    # Every step of the pattern was on the lights, in order.
    rest = iter(seen)
    assert all(step in rest for step in steps[1:]), seen
    assert rt.player.last_stop == "the pattern was over"
    # Back as they were: one on at its brightness, the others off.
    assert lit(sim) == [CANS[0]]
    assert hass.states.get(CANS[0]).attributes["brightness"] == 77


async def test_stopping_ends_the_pattern(hass, rt, sim, act):
    pattern = make_pattern(CANS, 0.2)
    steps = [pattern.on_at(index) for index in range(pattern.steps)]
    await rt.player.async_pattern("a pattern", steps, 0.2, delay=0)
    await asyncio.sleep(0.3)
    await act("stop")
    sent = sum(len(sim[entity].commands) for entity in CANS)
    await asyncio.sleep(0.5)
    assert not rt.player.playing
    assert sum(len(sim[entity].commands) for entity in CANS) == sent
    assert lit(sim) == []


async def test_the_action_chooses_the_lights_and_the_step(hass, rt, act, monkeypatch):
    played = {}

    async def record(name, steps, step_seconds, delay):
        played.update(steps=steps, step_seconds=step_seconds, delay=delay)

    monkeypatch.setattr(rt.player, "async_pattern", record)
    got = await act("camera_pattern", fixture="kitchen_cans", delay=3)
    assert got["lights"] == CANS and got["starts_in"] == 3
    assert (got["steps"], got["step_seconds"], got["seconds"]) == (7, 2.0, 14.0)
    assert played["steps"][1] == CANS and played["steps"][0] == []
    assert "for 19 seconds" in got["ask"]
    assert rt.player.last_pattern.entities == tuple(CANS)

    # A slow network makes the steps longer: time to send everything twice.
    rt.player.commands_per_second = 2
    got = await act("camera_pattern", room="kitchen")
    assert len(got["lights"]) > 4
    assert got["step_seconds"] >= len(got["lights"]) + 1

    with pytest.raises(HomeAssistantError, match="no fixture called `nowhere`"):
        await act("camera_pattern", fixture="nowhere")
    with pytest.raises(HomeAssistantError, match="say which"):
        await act("camera_pattern")
    with pytest.raises(HomeAssistantError, match="has no light"):
        await act("camera_pattern", entities=["light.not_there"])


# ---- A video -----------------------------------------------------------------

WIDE, TALL, RATE = 320, 240, 10
PLACES = {
    CANS[0]: (60, 60),
    CANS[1]: (240, 70),
    CANS[2]: (80, 180),
    CANS[3]: (250, 170),
}


def make_video(path, pattern, before=1.5):
    """A room where four discs of light follow the pattern, as a video file."""
    ys, xs = np.mgrid[0:TALL, 0:WIDE]
    rng = np.random.default_rng(3)
    with av.open(str(path), "w", format="mp4") as container:
        stream = container.add_stream("mpeg4", rate=RATE)
        stream.width, stream.height, stream.pix_fmt = WIDE, TALL, "yuv420p"
        stream.bit_rate = 2_000_000
        for index in range(int((before + pattern.seconds + 1.0) * RATE)):
            step = int((index / RATE - before - 0.2) // pattern.step_seconds)
            picture = np.full((TALL, WIDE), 0.1, np.float32)
            for entity, (x, y) in PLACES.items():
                on = (
                    entity in pattern.on_at(step) if 0 <= step < pattern.steps else True
                )
                if on:
                    picture += 0.85 * np.exp(-((np.hypot(xs - x, ys - y) / 9) ** 2))
            picture += rng.normal(0, 0.01, picture.shape)
            grey = (np.clip(picture, 0, 1) * 255).astype(np.uint8)
            frame = av.VideoFrame.from_ndarray(np.stack([grey] * 3, axis=2), "rgb24")
            for packet in stream.encode(frame):
                container.mux(packet)
        for packet in stream.encode():
            container.mux(packet)


def form(data: bytes) -> aiohttp.FormData:
    out = aiohttp.FormData()
    out.add_field("file", data, filename="lights.mp4")
    return out


def leftovers():
    return glob.glob(os.path.join(tempfile.gettempdir(), "lightstage-*.video"))


def test_a_video_file_becomes_frames(tmp_path):
    pattern = make_pattern(CANS, 1.0)
    make_video(tmp_path / "v.mp4", pattern)
    frames, times = read_video(str(tmp_path / "v.mp4"))
    assert len(frames) == len(times) > 80
    assert frames[0].shape == (80, 106)
    assert times[0] == 0 and times[-1] == pytest.approx(9.4, abs=0.3)


async def test_a_video_given_to_the_panel_says_where_each_light_is(
    hass, rt, hass_client, tmp_path
):
    client = await hass_client()
    pattern = make_pattern(CANS, 1.0)
    path = tmp_path / "v.mp4"
    await hass.async_add_executor_job(make_video, path, pattern)

    response = await client.post(URL, data=form(path.read_bytes()))
    assert response.status == 400
    assert "No pattern has been played" in (await response.json())["message"]

    rt.player.last_pattern = pattern
    response = await client.post(URL, data=form(path.read_bytes()))
    assert response.status == 200, await response.text()
    got = await response.json()
    assert got["missing"] == []
    found = {light["entity"]: light for light in got["seen"]}
    for entity, (x, y) in PLACES.items():
        assert found[entity]["x"] * WIDE == pytest.approx(x, abs=6)
        assert found[entity]["y"] * TALL == pytest.approx(y, abs=6)
    assert found[CANS[0]]["label"] == "kitchen_cans/1"
    assert found[CANS[0]]["name"]
    assert got["picture"].startswith("data:image/jpeg;base64,")
    assert got["pattern"]["entities"] == CANS
    # The video is gone from this machine.
    assert leftovers() == []


async def test_what_is_not_a_video_is_refused_and_not_kept(hass, rt, hass_client):
    client = await hass_client()
    rt.player.last_pattern = make_pattern(CANS, 1.0)
    response = await client.post(URL, data=form(b"this is not a video" * 50))
    assert response.status == 400
    assert "could not be read as a video" in (await response.json())["message"]
    assert leftovers() == []


async def test_videos_are_for_administrators(
    hass, entry, hass_client, hass_read_only_access_token
):
    client = await hass_client(hass_read_only_access_token)
    response = await client.post(URL, data=form(b"x"))
    assert response.status == 401
