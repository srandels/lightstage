"""Plan images: a picture of a floor to trace rooms over.

A person uploads a floor plan or a top-down scan image in the panel, says how
long one thing on it is, and draws rooms over it. The picture is a floor plan
of someone's home: it is kept in Home Assistant's storage folder, served only
to signed-in administrators, and deleted with Lightstage. It is not part of
the layout, and scenes never need it.
"""

from __future__ import annotations

import re
import shutil
from http import HTTPStatus
from pathlib import Path
from typing import Any

from aiohttp import web
from homeassistant.components.http import KEY_HASS_USER, HomeAssistantView
from homeassistant.core import HomeAssistant

from .const import DOMAIN

MAX_BYTES = 12 * 1024 * 1024
PLAN_FOLDER = "lightstage_plans"
_FLOOR = re.compile(r"^[a-z0-9_]+$")

# What a new picture starts with: a centimetre a pixel, until the person
# says how long something is.
DEFAULT_PLAN = {"x": 0.0, "y": 0.0, "metres_per_pixel": 0.01, "opacity": 0.6}


def image_kind(data: bytes) -> str | None:
    """The file ending for a picture, from its first bytes. None if not one.

    Only pictures that cannot carry scripts are taken: PNG, JPEG and WebP.
    """
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def plan_folder(hass: HomeAssistant) -> Path:
    """Where plan images are kept."""
    return Path(hass.config.path(".storage", PLAN_FOLDER))


def plan_path(hass: HomeAssistant, floor: str, kind: str) -> Path:
    """The file for one floor's picture."""
    return plan_folder(hass) / f"{floor}.{kind}"


def _write(folder: Path, floor: str, kind: str, data: bytes) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob(f"{floor}.*"):
        old.unlink()
    (folder / f"{floor}.{kind}").write_bytes(data)


def _delete(folder: Path, floor: str) -> None:
    for old in folder.glob(f"{floor}.*"):
        old.unlink()


def delete_all(hass: HomeAssistant) -> None:
    """Delete every plan image. Run in the executor."""
    shutil.rmtree(plan_folder(hass), ignore_errors=True)


async def async_remove_plan(hass: HomeAssistant, home: Any, floor: str) -> None:
    """Forget a floor's picture and delete its file."""
    await hass.async_add_executor_job(_delete, plan_folder(hass), floor)
    home.remove_plan(floor)


class PlanImageView(HomeAssistantView):
    """Upload and fetch a floor's plan image. For administrators."""

    url = "/api/lightstage/plan/{floor}"
    name = "api:lightstage:plan"

    def _home(self, request: web.Request, floor: str):
        if not request[KEY_HASS_USER].is_admin:
            raise web.HTTPUnauthorized
        if not _FLOOR.match(floor):
            raise web.HTTPBadRequest(
                text="a floor's ID is lower-case letters, digits, _"
            )
        hass: HomeAssistant = request.app["hass"]
        entries = hass.config_entries.async_loaded_entries(DOMAIN)
        if not entries:
            raise web.HTTPServiceUnavailable(text="Lightstage is not set up")
        return hass, entries[0].runtime_data.home

    async def get(self, request: web.Request, floor: str) -> web.StreamResponse:
        """The picture itself."""
        hass, home = self._home(request, floor)
        plan = home.plans.get(floor)
        if plan is None:
            raise web.HTTPNotFound
        return web.FileResponse(
            plan_path(hass, floor, plan["kind"]),
            headers={"Cache-Control": "private, no-store"},
        )

    async def post(self, request: web.Request, floor: str) -> web.Response:
        """Take a new picture for this floor, replacing any it had."""
        hass, home = self._home(request, floor)
        if (request.content_length or 0) > MAX_BYTES + 4096:
            raise web.HTTPRequestEntityTooLarge(MAX_BYTES, request.content_length or 0)
        data = b""
        reader = await request.multipart()
        while (part := await reader.next()) is not None:
            if getattr(part, "name", None) != "file":
                continue
            while chunk := await part.read_chunk():
                data += chunk
                if len(data) > MAX_BYTES:
                    raise web.HTTPRequestEntityTooLarge(MAX_BYTES, len(data))
        kind = image_kind(data)
        if kind is None:
            return self.json_message(
                "A plan image is a PNG, JPEG or WebP picture.", HTTPStatus.BAD_REQUEST
            )
        await hass.async_add_executor_job(_write, plan_folder(hass), floor, kind, data)
        return self.json(home.set_plan(floor, kind=kind, new_file=True))

    async def delete(self, request: web.Request, floor: str) -> web.Response:
        """Delete this floor's picture."""
        hass, home = self._home(request, floor)
        await async_remove_plan(hass, home, floor)
        return self.json({"removed": floor})
