"""Light positions that other floor plan projects already hold.

Two Home Assistant integrations let a person pin devices on a plan and
measure a length on it, which is enough to give each light a place in
metres:

- **Spatial Context** hands its map over through its `get_map` action (and
  its Export JSON): floors, rooms by name, and each device with `x_m`,
  `y_m` and `height_m` once the floor has a scale.
- **Device Floorplan** shows each plan as a sensor whose attributes give
  every device in pixels of the plan image, with metres for each pixel once
  the plan is measured.

Both shapes were read from the projects' own code and documents. Neither
has been tried against a running copy of either project.

This module reads those documents and adds what they hold to a layout. It
touches no registry and no light: finding which lights a device has is done
by whoever calls it.
"""

from __future__ import annotations

import copy
import re
from dataclasses import dataclass, field
from typing import Any

from .layout import LayoutError, validate_layout

SOURCES = ("spatial_context", "device_floorplan")

# Height given to a light whose source does not say how high it is.
ASSUMED_HEIGHT = 2.4


@dataclass
class Placed:
    """One thing on somebody's plan, in metres."""

    x: float
    y: float
    floor: str
    z: float | None = None
    room: str | None = None  # what people call the room
    area: str | None = None  # its Home Assistant area ID
    device: str | None = None  # the Home Assistant device ID
    entities: list[str] = field(default_factory=list)
    name: str | None = None


def snake(text: Any) -> str:
    """Any name as a layout ID."""
    return re.sub(r"[^a-z0-9]+", "_", str(text).lower()).strip("_")


def _number(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value)


def read_spatial_context(doc: Any) -> tuple[list[Placed], list[str]]:
    """What Spatial Context's `get_map` answer, or its Export JSON, holds."""
    if not isinstance(doc, dict) or not isinstance(doc.get("floors"), list):
        raise LayoutError(
            ["this is not a Spatial Context map: it has no list of `floors`"]
        )
    placed: list[Placed] = []
    notes: list[str] = []
    for floor in doc["floors"]:
        if not isinstance(floor, dict):
            continue
        floor_id = snake(floor.get("floor_id") or floor.get("name") or "floor")
        devices = [
            (room, device)
            for room in floor.get("rooms") or []
            if isinstance(room, dict)
            for device in room.get("devices") or []
            if isinstance(device, dict)
        ]
        if devices and not _number(floor.get("meters_per_unit")):
            notes.append(
                f"Floor `{floor_id}` has no scale in Spatial Context, so its "
                f"{len(devices)} devices have no place in metres. Measure a "
                "length there, then bring it in again."
            )
            continue
        for room, device in devices:
            x, y = _number(device.get("x_m")), _number(device.get("y_m"))
            if x is None or y is None:
                continue
            entity = device.get("entity_id")
            placed.append(
                Placed(
                    x=x,
                    y=y,
                    z=_number(device.get("height_m")),
                    floor=floor_id,
                    # Devices in no room come under a room with no ID.
                    room=room.get("name") if room.get("id") is not None else None,
                    device=device.get("device_id"),
                    entities=[entity] if isinstance(entity, str) else [],
                    name=device.get("name"),
                )
            )
    return placed, notes


def read_device_floorplan(plans: Any) -> tuple[list[Placed], list[str]]:
    """What Device Floorplan's plan sensors hold: one mapping of attributes each."""
    if isinstance(plans, dict):
        plans = [plans]
    if not isinstance(plans, list) or not all(isinstance(p, dict) for p in plans):
        raise LayoutError(
            ["this is not a Device Floorplan plan: give its sensor's attributes"]
        )
    placed: list[Placed] = []
    notes: list[str] = []
    for plan in plans:
        things = {**(plan.get("devices") or {}), **(plan.get("entities") or {})}
        if "devices" not in plan and "entities" not in plan:
            raise LayoutError(
                ["this is not a Device Floorplan plan: it has no `devices`"]
            )
        name = plan.get("plan_name") or plan.get("plan_id") or "plan"
        if plan.get("kind") == "view" or plan.get("image_type") == "angled":
            notes.append(f"Plan `{name}` is a view, not a plan from above: left out.")
            continue
        across = _number(plan.get("metres_per_px_x"))
        down = _number(plan.get("metres_per_px_y"))
        if not across or not down:
            if things:
                notes.append(
                    f"Plan `{name}` is not measured in Device Floorplan, so its "
                    f"{len(things)} devices have no place in metres. Measure it "
                    "there, then bring it in again."
                )
            continue
        floor_id = snake(plan.get("floor_id") or plan.get("plan_id") or name)
        areas = plan.get("areas") or {}
        in_devices = plan.get("devices") or {}
        for key, thing in things.items():
            if not isinstance(thing, dict):
                continue
            px, py = _number(thing.get("px")), _number(thing.get("py"))
            if px is None or py is None:
                continue
            entities = [e for e in thing.get("entities") or [] if isinstance(e, str)]
            if isinstance(thing.get("main_entity"), str):
                entities.insert(0, thing["main_entity"])
            if key not in in_devices:
                entities.insert(0, key)  # placed on its own, under its entity ID
            area = thing.get("area_id")
            placed.append(
                Placed(
                    x=px * across,
                    y=py * down,
                    floor=floor_id,
                    room=(areas.get(area) or {}).get("name") if area else None,
                    area=area if isinstance(area, str) else None,
                    device=key if key in in_devices else None,
                    entities=list(dict.fromkeys(entities)),
                    name=thing.get("name"),
                )
            )
    return placed, notes


def add_lights(
    doc: dict[str, Any], lights: list[tuple[str, Placed]]
) -> tuple[dict[str, Any], list[str], list[str]]:
    """Add lights at their places to a layout document.

    `lights` pairs a light's entity ID with where it is. A light the layout
    already holds is left alone. Returns the new document, the entity IDs
    added, and notes for the person.
    """
    doc = copy.deepcopy(doc)
    doc.setdefault("version", 1)
    floors = doc.setdefault("floors", [])
    held: set[str] = set()
    taken: dict[str, set[str]] = {"room": set(), "fixture": set()}
    for floor in floors:
        taken["room"] |= {room["id"] for room in floor.get("rooms") or []}
        for fixture in floor.get("fixtures") or []:
            taken["fixture"].add(fixture["id"])
            held |= {light.get("entity") for light in fixture.get("lights") or []}
            held |= {fixture.get("entity"), fixture.get("group")}

    def fresh(kind: str, wanted: str, also: str) -> str:
        wanted = wanted or kind
        choice, count = wanted, 1
        if choice in taken[kind] and also:
            choice = f"{wanted}_{also}"
        while choice in taken[kind]:
            count += 1
            choice = f"{wanted}_{count}"
        taken[kind].add(choice)
        return choice

    added: list[str] = []
    already = 0
    guessed = 0
    shared: set[str] = set()
    for entity, place in lights:
        if entity in held:
            already += 1
            continue
        held.add(entity)
        floor = next((f for f in floors if f["id"] == place.floor), None)
        if floor is None:
            floor = {"id": place.floor, "rooms": [], "fixtures": []}
            floors.append(floor)
        elif any(room.get("outline") for room in floor.get("rooms") or []):
            shared.add(place.floor)
        room_id = None
        if place.room or place.area:
            rooms = floor.setdefault("rooms", [])
            wanted = snake(place.area or place.room)
            room = next(
                (
                    r
                    for r in rooms
                    if (place.area and r.get("area") == place.area)
                    or r["id"] == wanted
                    or (place.room and r.get("name") == place.room)
                ),
                None,
            )
            if room is None:
                room = {"id": fresh("room", wanted, place.floor)}
                if place.room:
                    room["name"] = place.room
                if place.area:
                    room["area"] = place.area
                rooms.append(room)
            room_id = room["id"]
        spot: dict[str, Any] = {
            "entity": entity,
            "at": [
                round(place.x, 2),
                round(place.y, 2),
                round(ASSUMED_HEIGHT if place.z is None else place.z, 2),
            ],
        }
        if place.z is None:
            spot["estimated"] = True
            guessed += 1
        fixture: dict[str, Any] = {
            "id": fresh("fixture", snake(entity.split(".")[1]), "")
        }
        if place.name:
            fixture["name"] = str(place.name)
        if room_id:
            fixture["room"] = room_id
        fixture["lights"] = [spot]
        floor.setdefault("fixtures", []).append(fixture)
        added.append(entity)

    notes: list[str] = []
    if already:
        notes.append(
            f"{already} lights were already in the layout and were left alone."
        )
    if guessed:
        notes.append(
            f"{guessed} lights came with no height: they were put at "
            f"{ASSUMED_HEIGHT} m and marked as estimated."
        )
    for floor_id in sorted(shared):
        notes.append(
            f"Floor `{floor_id}` already has rooms drawn here. The lights brought "
            "in are measured from the corner of the other plan, which may not "
            "be the corner of this one: look at the plan and drag them if so."
        )
    problems = validate_layout(doc)
    if problems:
        raise LayoutError(problems)
    return doc, added, notes
