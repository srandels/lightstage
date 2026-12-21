"""From an Apple RoomPlan export to a layout document.

RoomPlan is the room scanner built into iPhones and iPads with LiDAR. Apps
that use it can save what it found as JSON: a `CapturedRoom`, or a
`CapturedStructure` holding several. It gives each room's floor as a real
outline, its walls with their heights, and its doors, windows and furniture.
It knows nothing about lights, so the layout this writes has rooms and
anchors and no light spots.

The shape of the JSON was taken from real exports (version 2, iOS 17 and
later): metres, y up, every surface's `transform` a flat list of 16 numbers
by column, and the floor's `polygonCorners` in the floor's own plane.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import numpy as np

from .glb import ScanError

_KINDS = ("doors", "windows", "openings", "objects")


def read_roomplan(path: str | Path) -> list[dict[str, Any]]:
    """The rooms in a RoomPlan JSON file."""
    try:
        doc = json.loads(Path(path).read_text())
    except (OSError, ValueError) as error:
        raise ScanError(f"{path} cannot be read as JSON: {error}") from error
    if not isinstance(doc, dict):
        raise ScanError(f"{path} is not a RoomPlan export")
    rooms = doc.get("rooms") if isinstance(doc.get("rooms"), list) else [doc]
    rooms = [room for room in rooms if isinstance(room, dict) and "walls" in room]
    if not rooms:
        raise ScanError(
            f"{path} is not a RoomPlan export: it has no `walls`. Export the "
            "scan as JSON (a CapturedRoom or CapturedStructure)."
        )
    return rooms


def _matrix(surface: dict[str, Any]) -> np.ndarray:
    values = surface.get("transform")
    if not isinstance(values, list) or len(values) != 16:
        raise ScanError("a surface in the export has no usable `transform`")
    return np.array(values, float).reshape(4, 4).T


def _placed(surface: dict[str, Any], points: list[list[float]]) -> np.ndarray:
    """Points in a surface's own axes, as world x, y, z."""
    local = np.array([[*point, 0.0, 0.0][:3] for point in points], float)
    matrix = _matrix(surface)
    return local @ matrix[:3, :3].T + matrix[:3, 3]


def _kind(thing: dict[str, Any]) -> str:
    """`{"door": {"isOpen": false}}` is `door`."""
    category = thing.get("category")
    if isinstance(category, dict) and category:
        return next(iter(category))
    return str(category or "thing")


def _snake(name: str) -> str:
    """`livingRoom` is `living_room`."""
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", name).lower()
    return re.sub(r"[^a-z0-9]+", "_", name).strip("_") or "thing"


class _Names:
    """IDs that do not repeat: `sofa`, `sofa_2`, `sofa_3`."""

    def __init__(self) -> None:
        self.used: dict[str, int] = {}

    def take(self, wanted: str) -> str:
        count = self.used.get(wanted, 0) + 1
        self.used[wanted] = count
        return wanted if count == 1 else f"{wanted}_{count}"


def _floor_corners(room: dict[str, Any]) -> np.ndarray | None:
    """The room's floor outline in world x, y, z, or None if it has none."""
    floors = [f for f in room.get("floors") or [] if isinstance(f, dict)]
    if floors:
        # The largest, should a room ever have more than one.
        floor = max(
            floors, key=lambda f: float(np.prod((f.get("dimensions") or [0, 0])[:2]))
        )
        corners = floor.get("polygonCorners") or []
        if len(corners) < 3:
            wide, deep = (floor.get("dimensions") or [0, 0, 0])[:2]
            half = [wide / 2, deep / 2]
            corners = [
                [-half[0], -half[1]],
                [half[0], -half[1]],
                [half[0], half[1]],
                [-half[0], half[1]],
            ]
        if all(len(c) >= 2 for c in corners):
            return _placed(floor, corners)
    return _walked(room)


def _walked(room: dict[str, Any]) -> np.ndarray | None:
    """An outline from the walls alone: walk from each wall's end to the next."""
    ends = []
    for wall in room.get("walls") or []:
        half = (wall.get("dimensions") or [0])[0] / 2
        ends.append(_placed(wall, [[-half, 0, 0], [half, 0, 0]]))
    if len(ends) < 3:
        return None
    left = list(range(1, len(ends)))
    path = [ends[0][0], ends[0][1]]
    while left:
        here = path[-1]
        gap, index, flip = min(
            (float(np.linalg.norm(ends[i][end] - here)), i, end)
            for i in left
            for end in (0, 1)
        )
        if gap > 0.5:
            return None  # the walls do not go all the way round
        left.remove(index)
        path.append(ends[index][1 - flip])
    return np.array(path[:-1]) if np.linalg.norm(path[-1] - path[0]) < 0.5 else None


def roomplan_layout(
    rooms: list[dict[str, Any]], floor_id: str = "ground", align: bool = True
) -> tuple[dict[str, Any], list[str]]:
    """A layout document from RoomPlan rooms, and notes for the person."""
    notes: list[str] = []
    # Which way the walls run, over every room, so that all turn together.
    swing = 0j
    total = 0.0
    for room in rooms:
        for wall in room.get("walls") or []:
            matrix = _matrix(wall)
            wide = float((wall.get("dimensions") or [0])[0])
            swing += wide * np.exp(4j * np.arctan2(matrix[2, 0], matrix[0, 0]))
            total += wide
    turn = (
        -float(np.angle(swing)) / 4
        if align and total and abs(swing) > 0.2 * total
        else 0.0
    )
    cos, sin = np.cos(turn), np.sin(turn)

    def plan(points: np.ndarray) -> np.ndarray:
        # Seen from above, x runs right and z runs down the picture.
        x, z = points[:, 0], points[:, 2]
        return np.stack([x * cos - z * sin, x * sin + z * cos], axis=1)

    stories = sorted({int(room.get("story") or 0) for room in rooms})
    found = []
    for number, room in enumerate(rooms, 1):
        corners = _floor_corners(room)
        if corners is None:
            notes.append(
                f"Room {number} has no floor and its walls do not close: left out."
            )
            continue
        found.append((room, corners))
    if not found:
        raise ScanError("no room in the export has an outline")
    every = np.concatenate([plan(corners) for _, corners in found])
    origin = np.floor(every.min(axis=0) * 100) / 100

    room_names = _Names()
    anchor_names = _Names()
    floors: dict[int, dict[str, Any]] = {}
    for room, corners in found:
        story = int(room.get("story") or 0)
        ident = (
            floor_id if len(stories) == 1 else f"{floor_id}_{stories.index(story) + 1}"
        )
        floor = floors.setdefault(
            story, {"id": ident, "accuracy": 0.05, "rooms": [], "anchors": []}
        )
        labels = [
            _snake(str(section.get("label")))
            for section in room.get("sections") or []
            if isinstance(section, dict)
            and section.get("label") not in (None, "unidentified")
        ]
        room_id = room_names.take(labels[0] if labels else "room")
        outline = _tidy((plan(corners) - origin).tolist())
        entry: dict[str, Any] = {"id": room_id, "outline": outline}
        heights = [
            w["dimensions"][1]
            for w in room.get("walls") or []
            if len(w.get("dimensions") or []) > 1
        ]
        if heights:
            entry["height"] = round(float(np.median(heights)), 2)
            if max(heights) - min(heights) > 0.3:
                notes.append(
                    f"{room_id}: the ceiling is not level ({min(heights):.2f} to "
                    f"{max(heights):.2f} m). The layout keeps one height, "
                    f"{entry['height']} m."
                )
        if len(labels) > 1:
            notes.append(
                f"{room_id} also holds: {', '.join(labels[1:])}. Divide it if you wish."
            )
        floor["rooms"].append(entry)
        for kind in _KINDS:
            for thing in room.get(kind) or []:
                at = plan(_matrix(thing)[:3, 3][None, :])[0] - origin
                floor["anchors"].append(
                    {
                        "id": anchor_names.take(_snake(_kind(thing))),
                        "at": [round(float(at[0]), 2), round(float(at[1]), 2)],
                        "room": room_id,
                    }
                )
    out = []
    for story in sorted(floors):
        floor = floors[story]
        if not floor["anchors"]:
            del floor["anchors"]
        out.append(floor)
    return {"version": 1, "floors": out}, notes


def _tidy(points: list[list[float]]) -> list[list[float]]:
    """Corners to the centimetre, with none said twice in a row."""
    kept: list[list[float]] = []
    for x, y in points:
        corner = [round(x, 2), round(y, 2)]
        if not kept or corner != kept[-1]:
            kept.append(corner)
    if len(kept) > 1 and kept[0] == kept[-1]:
        kept.pop()
    return kept
