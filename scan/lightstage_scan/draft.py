"""What the scan tool hands over: a draft layout and pictures to check it by."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import yaml
from PIL import Image, ImageDraw

from .shapes import Patch
from .views import Frame, View

_HEADER = """\
# A draft layout from a 3D scan, made by lightstage_scan.
#
# It is a proposal. Every light here is a bright patch on the scanned
# ceiling: check each against labelled.png, remove what is not a light, and
# add what the scan missed (hanging and standing lights are too thin to
# scan). No light has a bulb yet: match bulbs to spots in Lightstage.
# The whole scan is one room: divide it into rooms in the Lightstage panel,
# over walls.png.
#
# This file describes a home. Keep it private.
"""


def draft_layout(
    frame: Frame,
    outline: list[list[float]],
    patches: list[Patch],
    floor_id: str = "ground",
    room_id: str = "scan",
) -> dict[str, Any]:
    """A layout document: one room, and a spot with no bulb for each light."""
    height = round(float(frame.height), 2)
    room: dict[str, Any] = {"id": room_id, "height": height}
    if len(outline) >= 3:
        room["outline"] = outline
    fixtures = [
        {
            "id": patch.label.lower(),
            "room": room_id,
            "role": "general",
            "mount": "ceiling",
            "beam": "down",
            "lights": [{"entity": None, "at": [patch.x, patch.y, height]}],
        }
        for patch in patches
        if patch.light
    ]
    floor: dict[str, Any] = {"id": floor_id, "accuracy": 0.1, "rooms": [room]}
    if fixtures:
        floor["fixtures"] = fixtures
    return {"version": 1, "floors": [floor]}


def layout_text(doc: dict[str, Any]) -> str:
    return _HEADER + yaml.safe_dump(doc, sort_keys=False, default_flow_style=None)


def save_view(view: View, folder: Path, name: str) -> None:
    """A picture, and beside it the height of what it shows.

    The height picture is 16-bit: millimetres above the floor, plus one, so
    that 0 means nothing was scanned there.
    """
    Image.fromarray(view.colour).save(folder / f"{name}.png")
    millimetres = np.where(view.seen, np.clip(view.height * 1000 + 1, 1, 65535), 0)
    Image.fromarray(millimetres.astype(np.uint16)).save(folder / f"{name}-height.png")


def save_labelled(
    ceiling: View,
    outline: list[list[float]],
    patches: list[Patch],
    scale: float,
    path: Path,
) -> None:
    """The ceiling with a label on every patch: what the person answers against."""
    # Twice the size, so labels can be read without hiding what they name.
    grow = 2
    image = Image.fromarray(ceiling.colour).resize(
        (ceiling.colour.shape[1] * grow, ceiling.colour.shape[0] * grow), Image.NEAREST
    )
    draw = ImageDraw.Draw(image)
    to_pixel = grow / scale
    if len(outline) >= 3:
        corners = [(x * to_pixel, y * to_pixel) for x, y in outline]
        draw.line([*corners, corners[0]], fill=(0, 140, 255), width=2)
    for patch in patches:
        x, y = patch.x * to_pixel, patch.y * to_pixel
        reach = max(patch.across * to_pixel / 2 + 6, 12)
        ink = (220, 0, 0) if patch.light else (150, 90, 0)
        draw.ellipse([x - reach, y - reach, x + reach, y + reach], outline=ink, width=2)
        box = draw.textbbox((0, 0), patch.label)
        wide, tall = box[2] - box[0], box[3] - box[1]
        left, top = x + reach + 2, y - tall / 2 - 2
        draw.rectangle(
            [left - 2, top - 1, left + wide + 2, top + tall + 4], fill=(255, 255, 255)
        )
        draw.text((left, top), patch.label, fill=ink)
    image.save(path)


def save_crops(ceiling: View, patches: list[Patch], scale: float, folder: Path) -> None:
    """A close look at each patch: a metre square, enlarged."""
    folder.mkdir(exist_ok=True)
    half = round(0.5 / scale)
    tall, wide = ceiling.colour.shape[:2]
    for patch in patches:
        row, col = round(patch.y / scale), round(patch.x / scale)
        top, left = max(row - half, 0), max(col - half, 0)
        crop = ceiling.colour[top : min(row + half, tall), left : min(col + half, wide)]
        if crop.size:
            image = Image.fromarray(crop)
            image = image.resize((image.width * 3, image.height * 3), Image.NEAREST)
            image.save(folder / f"{patch.label}.png")
