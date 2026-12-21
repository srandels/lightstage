"""Take a video of the lights running a pattern, and say what it showed.

A video of a room is home data. It is kept in a temporary file only while
it is read, on this machine, and deleted before the answer is sent.
"""

from __future__ import annotations

import base64
import contextlib
import os
import tempfile
from http import HTTPStatus
from typing import Any

from aiohttp import web
from homeassistant.components.http import KEY_HASS_USER, HomeAssistantView
from homeassistant.core import HomeAssistant

from .const import DOMAIN

# A phone films about 2 MB a second; a pattern takes well under a minute.
MAX_BYTES = 400 * 1024 * 1024


def _read(path: str, pattern: Any) -> dict[str, Any]:
    """Read the video. Runs off the event loop."""
    from .camera import LEAD, read_frames
    from .video import read_video, still

    frames, times = read_video(path)
    reading = read_frames(frames, times, pattern)
    answer = reading.as_dict()
    # A picture to show the lights on: from the step when all were on.
    on_step = LEAD.index(True)
    picture = still(path, reading.starts_at + (on_step + 0.75) * pattern.step_seconds)
    answer["picture"] = (
        "data:image/jpeg;base64," + base64.b64encode(picture).decode()
        if picture
        else None
    )
    return answer


class CameraVideoView(HomeAssistantView):
    """Upload a video of the last pattern played. For administrators."""

    url = "/api/lightstage/camera"
    name = "api:lightstage:camera"

    async def post(self, request: web.Request) -> web.Response:
        """Read a video and answer with where each light was seen."""
        from .camera import CameraError

        if not request[KEY_HASS_USER].is_admin:
            raise web.HTTPUnauthorized
        hass: HomeAssistant = request.app["hass"]
        entries = hass.config_entries.async_loaded_entries(DOMAIN)
        if not entries:
            raise web.HTTPServiceUnavailable(text="Lightstage is not set up")
        runtime = entries[0].runtime_data
        pattern = runtime.player.last_pattern
        if pattern is None:
            return self.json_message(
                "No pattern has been played since Home Assistant started. Play "
                "the pattern and film it first.",
                HTTPStatus.BAD_REQUEST,
            )
        if (request.content_length or 0) > MAX_BYTES + 4096:
            raise web.HTTPRequestEntityTooLarge(MAX_BYTES, request.content_length or 0)

        handle, path = await hass.async_add_executor_job(
            lambda: tempfile.mkstemp(prefix="lightstage-", suffix=".video")
        )
        try:
            size = 0
            with os.fdopen(handle, "wb") as file:
                reader = await request.multipart()
                while (part := await reader.next()) is not None:
                    if getattr(part, "name", None) != "file":
                        continue
                    while chunk := await part.read_chunk(256 * 1024):
                        size += len(chunk)
                        if size > MAX_BYTES:
                            raise web.HTTPRequestEntityTooLarge(MAX_BYTES, size)
                        await hass.async_add_executor_job(file.write, chunk)
            if not size:
                return self.json_message("No video was sent.", HTTPStatus.BAD_REQUEST)
            try:
                answer = await hass.async_add_executor_job(_read, path, pattern)
            except CameraError as error:
                return self.json_message(str(error), HTTPStatus.BAD_REQUEST)
        finally:
            await hass.async_add_executor_job(_forget, path)

        layout = runtime.home.layout
        for light in answer["seen"]:
            spot = layout.by_entity.get(light["entity"])
            state = hass.states.get(light["entity"])
            light["label"] = spot.label if spot else None
            light["name"] = state.name if state else light["entity"]
        answer["pattern"] = pattern.as_dict()
        return self.json(answer)


def _forget(path: str) -> None:
    with contextlib.suppress(FileNotFoundError):
        os.remove(path)
