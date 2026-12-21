"""The layout: a map of where a home's lights are.

Pure Python. Nothing here imports Home Assistant, so the format can be read,
checked and edited anywhere. The format is described in docs/design.md.

A layout is a plain document (dicts and lists, as loaded from YAML or JSON).
`validate_layout` says what is wrong with one, `Layout` gives a checked,
flattened view of it for scenes to select from, and the `set_*` / `remove`
functions return a changed copy or raise `LayoutError`.
"""

from __future__ import annotations

import copy
import re
from dataclasses import dataclass
from typing import Any

LAYOUT_VERSION = 1

ROLES = ("task", "general", "ambient", "accent", "decorative")
MOUNTS = ("ceiling", "wall", "table", "floor", "strip")
BEAMS = ("omni", "down", "up", "aimed")
SHAPES = ("ring", "row", "grid", "single", "path")

DEFAULT_ROLE = "general"
DEFAULT_MOUNT = "ceiling"
DEFAULT_BEAM = "omni"
DEFAULT_CEILING = 2.4
# Height in metres a light is taken to be at when `at` gives no z.
MOUNT_HEIGHT = {"wall": 1.6, "table": 0.7, "floor": 1.5, "strip": 0.3}

_ID = re.compile(r"^[a-z0-9_]+$")

_FLOOR_KEYS = {"id", "name", "accuracy", "rooms", "anchors", "fixtures"}
_ROOM_KEYS = {"id", "name", "area", "outline", "height"}
_ANCHOR_KEYS = {"id", "name", "at", "room", "estimated"}
_FIXTURE_KEYS = {
    "id", "name", "room", "shape", "group", "switch", "role", "mount", "beam",
    "lights", "path", "entity", "quirks",
}  # fmt: skip
_LIGHT_KEYS = {
    "entity", "at", "label", "role", "mount", "beam", "aim", "estimated", "quirks",
}  # fmt: skip
_QUIRK_KEYS = {"min_brightness", "repaint"}


class LayoutError(ValueError):
    """A layout, or a change to one, that does not hold together."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


@dataclass(frozen=True)
class Spot:
    """One place where a light is, with everything a scene can select by."""

    label: str
    entity: str | None
    floor: str
    room: str | None
    fixture: str
    index: int
    x: float
    y: float
    z: float
    role: str
    mount: str
    beam: str
    estimated: bool = False
    switch: str | None = None
    group: str | None = None
    min_brightness: int | None = None

    def as_dict(self) -> dict[str, Any]:
        """The spot as plain data, for answers to people and agents."""
        out: dict[str, Any] = {
            "label": self.label,
            "entity": self.entity,
            "floor": self.floor,
            "room": self.room,
            "fixture": self.fixture,
            "at": [round(self.x, 2), round(self.y, 2), round(self.z, 2)],
            "role": self.role,
            "mount": self.mount,
            "beam": self.beam,
        }
        if self.estimated:
            out["estimated"] = True
        if self.switch:
            out["switch"] = self.switch
        return out


def empty_layout() -> dict[str, Any]:
    """A layout with nothing in it."""
    return {"version": LAYOUT_VERSION, "floors": []}


def migrate_layout(doc: dict[str, Any]) -> dict[str, Any]:
    """Bring a layout written by an older version up to this one.

    There is only version 1 so far. This is the one place a format change
    adds its step, so that every stored and imported layout passes through it.
    """
    version = doc.get("version") if isinstance(doc, dict) else None
    if version is None or not isinstance(version, int):
        raise LayoutError(["the layout needs a whole-number `version`"])
    if version > LAYOUT_VERSION:
        raise LayoutError(
            [
                f"the layout is version {version}, newer than this Lightstage "
                f"understands ({LAYOUT_VERSION}); update Lightstage"
            ]
        )
    # if version == 1: doc = _one_to_two(doc)
    return doc


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _is_point(value: Any, sizes: tuple[int, ...]) -> bool:
    return (
        isinstance(value, (list, tuple))
        and len(value) in sizes
        and all(_is_number(v) for v in value)
    )


def _check_keys(item: dict, allowed: set[str], what: str, problems: list[str]) -> None:
    for key in sorted(set(item) - allowed):
        problems.append(f"{what}: has no `{key}`")


def _check_id(item: Any, what: str, problems: list[str]) -> str | None:
    if not isinstance(item, dict):
        problems.append(f"{what}: must be a mapping")
        return None
    ident = item.get("id")
    if not isinstance(ident, str) or not _ID.match(ident):
        problems.append(
            f"{what}: needs an `id` of lower-case letters, digits and underscores"
        )
        return None
    return ident


def _check_character(item: dict, what: str, problems: list[str]) -> None:
    for key, allowed in (("role", ROLES), ("mount", MOUNTS), ("beam", BEAMS)):
        if key in item and item[key] not in allowed:
            problems.append(f"{what}: `{key}` must be one of {', '.join(allowed)}")
    quirks = item.get("quirks")
    if quirks is None:
        return
    if not isinstance(quirks, dict):
        problems.append(f"{what}: `quirks` must be a mapping")
        return
    _check_keys(quirks, _QUIRK_KEYS, f"{what} quirks", problems)
    low = quirks.get("min_brightness")
    if low is not None and not (
        isinstance(low, int) and not isinstance(low, bool) and 1 <= low <= 255
    ):
        problems.append(f"{what}: `min_brightness` is a whole number from 1 to 255")
    if "repaint" in quirks and not isinstance(quirks["repaint"], bool):
        problems.append(f"{what}: `repaint` is true or false")


def _check_entity(value: Any, what: str, problems: list[str]) -> None:
    if value is not None and not (
        isinstance(value, str) and re.match(r"^light\.[a-z0-9_]+$", value)
    ):
        problems.append(f"{what}: `entity` must be a light entity ID or null")


def default_label(fixture: dict[str, Any], index: int) -> str:
    """What a spot is called when it has no label of its own."""
    if len(fixture.get("lights") or []) <= 1:
        return str(fixture.get("id"))
    return f"{fixture.get('id')}/{index + 1}"


def validate_layout(doc: Any) -> list[str]:
    """Everything wrong with a layout document. Empty when it is sound."""
    problems: list[str] = []
    if not isinstance(doc, dict):
        return ["the layout must be a mapping"]
    if doc.get("version") != LAYOUT_VERSION:
        problems.append(f"`version` must be {LAYOUT_VERSION}")
    _check_keys(doc, {"version", "floors"}, "the layout", problems)
    floors = doc.get("floors")
    if not isinstance(floors, list):
        return [*problems, "`floors` must be a list"]

    seen: dict[str, set[str]] = {
        kind: set() for kind in ("floor", "room", "anchor", "fixture", "label")
    }
    entities: set[str] = set()

    def unique(kind: str, ident: str, what: str) -> None:
        if ident in seen[kind]:
            problems.append(f"{what}: there is already a {kind} called `{ident}`")
        seen[kind].add(ident)

    def entity_once(entity: Any, what: str) -> None:
        _check_entity(entity, what, problems)
        if isinstance(entity, str):
            if entity in entities:
                problems.append(f"{what}: `{entity}` is already at another spot")
            entities.add(entity)

    for number, floor in enumerate(floors, 1):
        floor_id = _check_id(floor, f"floor {number}", problems)
        if floor_id is None:
            continue
        what = f"floor `{floor_id}`"
        unique("floor", floor_id, what)
        _check_keys(floor, _FLOOR_KEYS, what, problems)
        accuracy = floor.get("accuracy")
        if accuracy is not None and not (_is_number(accuracy) and accuracy > 0):
            problems.append(f"{what}: `accuracy` is a distance in metres")

        rooms_here: set[str] = set()
        for index, room in enumerate(floor.get("rooms") or [], 1):
            room_id = _check_id(room, f"{what} room {index}", problems)
            if room_id is None:
                continue
            rwhat = f"room `{room_id}`"
            unique("room", room_id, rwhat)
            rooms_here.add(room_id)
            _check_keys(room, _ROOM_KEYS, rwhat, problems)
            outline = room.get("outline")
            if outline is not None and not (
                isinstance(outline, list)
                and len(outline) >= 3
                and all(_is_point(p, (2,)) for p in outline)
            ):
                problems.append(
                    f"{rwhat}: `outline` is three or more [x, y] corners in metres"
                )
            height = room.get("height")
            if height is not None and not (_is_number(height) and height > 0):
                problems.append(f"{rwhat}: `height` is the ceiling height in metres")

        for index, anchor in enumerate(floor.get("anchors") or [], 1):
            anchor_id = _check_id(anchor, f"{what} anchor {index}", problems)
            if anchor_id is None:
                continue
            awhat = f"anchor `{anchor_id}`"
            unique("anchor", anchor_id, awhat)
            _check_keys(anchor, _ANCHOR_KEYS, awhat, problems)
            if not _is_point(anchor.get("at"), (2, 3)):
                problems.append(f"{awhat}: `at` is [x, y] or [x, y, z] in metres")
            if anchor.get("room") is not None and anchor["room"] not in rooms_here:
                problems.append(f"{awhat}: no room `{anchor['room']}` on this floor")

        for index, fixture in enumerate(floor.get("fixtures") or [], 1):
            fixture_id = _check_id(fixture, f"{what} fixture {index}", problems)
            if fixture_id is None:
                continue
            fwhat = f"fixture `{fixture_id}`"
            unique("fixture", fixture_id, fwhat)
            _check_keys(fixture, _FIXTURE_KEYS, fwhat, problems)
            _check_character(fixture, fwhat, problems)
            if fixture.get("room") is not None and fixture["room"] not in rooms_here:
                problems.append(f"{fwhat}: no room `{fixture['room']}` on this floor")
            shape = fixture.get("shape")
            if shape is not None and shape not in SHAPES:
                problems.append(f"{fwhat}: `shape` must be one of {', '.join(SHAPES)}")
            if fixture.get("group") is not None:
                _check_entity(fixture["group"], f"{fwhat} group", problems)
            switch = fixture.get("switch")
            if switch is not None and not (isinstance(switch, str) and switch):
                problems.append(f"{fwhat}: `switch` is a name")

            if shape == "path":
                path = fixture.get("path")
                if not (
                    isinstance(path, list)
                    and len(path) >= 2
                    and all(_is_point(p, (2, 3)) for p in path)
                ):
                    problems.append(f"{fwhat}: a path needs two or more `path` points")
                if "lights" in fixture:
                    problems.append(f"{fwhat}: a path has one `entity`, not `lights`")
                entity_once(fixture.get("entity"), fwhat)
                unique("label", fixture_id, fwhat)
                continue
            for key in ("path", "entity"):
                if key in fixture:
                    problems.append(f"{fwhat}: `{key}` is only for `shape: path`")
            lights = fixture.get("lights")
            if not isinstance(lights, list) or not lights:
                problems.append(f"{fwhat}: needs at least one light in `lights`")
                continue
            for place, light in enumerate(lights):
                lwhat = f"{fwhat} light {place + 1}"
                if not isinstance(light, dict):
                    problems.append(f"{lwhat}: must be a mapping")
                    continue
                _check_keys(light, _LIGHT_KEYS, lwhat, problems)
                _check_character(light, lwhat, problems)
                if not _is_point(light.get("at"), (2, 3)):
                    problems.append(f"{lwhat}: `at` is [x, y] or [x, y, z] in metres")
                if "entity" not in light:
                    problems.append(
                        f"{lwhat}: needs `entity` (null while no bulb is matched)"
                    )
                entity_once(light.get("entity"), lwhat)
                label = light.get("label")
                if label is not None and not (isinstance(label, str) and label):
                    problems.append(f"{lwhat}: `label` is short text")
                    label = None
                unique("label", label or default_label(fixture, place), lwhat)
                if "estimated" in light and not isinstance(light["estimated"], bool):
                    problems.append(f"{lwhat}: `estimated` is true or false")
                if "aim" in light and not _is_point(light["aim"], (2, 3)):
                    problems.append(
                        f"{lwhat}: `aim` is a direction [x, y] or [x, y, z]"
                    )
    return problems


class Layout:
    """A sound layout, flattened for selecting from.

    Raises `LayoutError` if the document is not sound.
    """

    def __init__(self, doc: dict[str, Any]) -> None:
        problems = validate_layout(doc)
        if problems:
            raise LayoutError(problems)
        self.doc = doc
        self.floors: dict[str, dict[str, Any]] = {}
        self.rooms: dict[str, dict[str, Any]] = {}
        self.room_floor: dict[str, str] = {}
        self.anchors: dict[str, dict[str, Any]] = {}
        self.anchor_floor: dict[str, str] = {}
        self.fixtures: dict[str, dict[str, Any]] = {}
        self.fixture_floor: dict[str, str] = {}
        self.spots: list[Spot] = []
        for floor in doc["floors"]:
            floor_id = floor["id"]
            self.floors[floor_id] = floor
            for room in floor.get("rooms") or []:
                self.rooms[room["id"]] = room
                self.room_floor[room["id"]] = floor_id
            for anchor in floor.get("anchors") or []:
                self.anchors[anchor["id"]] = anchor
                self.anchor_floor[anchor["id"]] = floor_id
            for fixture in floor.get("fixtures") or []:
                self.fixtures[fixture["id"]] = fixture
                self.fixture_floor[fixture["id"]] = floor_id
                self.spots.extend(self._spots_of(floor_id, fixture))
        self.by_label = {spot.label: spot for spot in self.spots}
        self.by_entity = {spot.entity: spot for spot in self.spots if spot.entity}

    def _height(self, fixture: dict[str, Any], mount: str) -> float:
        if mount in MOUNT_HEIGHT:
            return MOUNT_HEIGHT[mount]
        room = self.rooms.get(fixture.get("room") or "")
        return float((room or {}).get("height") or DEFAULT_CEILING)

    def _spots_of(self, floor_id: str, fixture: dict[str, Any]) -> list[Spot]:
        if fixture.get("shape") == "path":
            # One entity along a line: it is selected by the middle of its path.
            path = fixture["path"]
            lights = [{"entity": fixture.get("entity"), "at": path[len(path) // 2]}]
        else:
            lights = fixture["lights"]
        out = []
        for index, light in enumerate(lights):
            mount = light.get("mount") or fixture.get("mount") or DEFAULT_MOUNT
            at = light["at"]
            quirks = {**(fixture.get("quirks") or {}), **(light.get("quirks") or {})}
            out.append(
                Spot(
                    label=light.get("label") or default_label(fixture, index),
                    entity=light.get("entity"),
                    floor=floor_id,
                    room=fixture.get("room"),
                    fixture=fixture["id"],
                    index=index,
                    x=float(at[0]),
                    y=float(at[1]),
                    z=float(at[2]) if len(at) > 2 else self._height(fixture, mount),
                    role=light.get("role") or fixture.get("role") or DEFAULT_ROLE,
                    mount=mount,
                    beam=light.get("beam") or fixture.get("beam") or DEFAULT_BEAM,
                    estimated=bool(light.get("estimated")),
                    switch=fixture.get("switch"),
                    group=fixture.get("group"),
                    min_brightness=quirks.get("min_brightness"),
                )
            )
        return out

    def anchor_point(self, name: str) -> tuple[float, float]:
        """Where an anchor is on its floor's plan."""
        at = self.anchors[name]["at"]
        return float(at[0]), float(at[1])

    def waiting(self) -> list[Spot]:
        """Spots whose bulb has not been matched yet."""
        return [spot for spot in self.spots if not spot.entity]

    def groups(self) -> dict[str, list[str]]:
        """Group entity -> its bulbs, for fixtures whose every spot is matched."""
        out: dict[str, list[str]] = {}
        for fixture in self.fixtures.values():
            members = [light.get("entity") for light in fixture.get("lights") or []]
            if fixture.get("group") and len(members) > 1 and all(members):
                out[fixture["group"]] = members
        return out

    def describe_room(self, room_id: str) -> str:
        """A room in a few lines, for an agent or a person to read."""
        if room_id not in self.rooms:
            raise LayoutError([f"no room called `{room_id}` in the layout"])
        room = self.rooms[room_id]
        floor_id = self.room_floor[room_id]
        lines = [f"Room {room_id} on floor {floor_id}."]
        outline = room.get("outline")
        if outline:
            xs = [p[0] for p in outline]
            ys = [p[1] for p in outline]
            lines[0] += (
                f" Spans x {min(xs):g} to {max(xs):g} m,"
                f" y {min(ys):g} to {max(ys):g} m."
            )
            if not is_rectangle(outline):
                # The span alone would mislead: say the real shape.
                corners = ", ".join(f"({p[0]:g}, {p[1]:g})" for p in outline)
                lines[0] += (
                    f" Not a rectangle: {floor_area(outline):.1f} m² inside"
                    f" corners {corners}."
                )
        if room.get("height"):
            lines[0] += f" Ceiling at {room['height']:g} m."
        if room.get("area"):
            lines[0] += f" Home Assistant area: {room['area']}."
        anchors = [
            f"{a['id']} at ({a['at'][0]:g}, {a['at'][1]:g})"
            for a in self.floors[floor_id].get("anchors") or []
            if a.get("room") == room_id
            or (a.get("room") is None and _inside(a["at"], outline))
        ]
        lines.append("Anchors: " + (", ".join(anchors) if anchors else "none") + ".")
        fixtures = [f for f in self.fixtures.values() if f.get("room") == room_id]
        if not fixtures:
            lines.append("No fixtures.")
        for fixture in fixtures:
            spots = [s for s in self.spots if s.fixture == fixture["id"]]
            facts = [fixture.get("shape") or ("single" if len(spots) == 1 else "row")]
            facts.append(f"{len(spots)} light{'s' if len(spots) != 1 else ''}")
            for key in ("role", "mount", "beam"):
                values = sorted({getattr(s, key) for s in spots})
                facts.append("/".join(values))
            if fixture.get("switch"):
                facts.append(f"wall switch {fixture['switch']}")
            if fixture.get("group"):
                facts.append(f"group {fixture['group']}")
            lines.append(f"Fixture {fixture['id']}: {', '.join(facts)}.")
            for spot in spots:
                notes = []
                if not spot.entity:
                    notes.append("no bulb matched yet")
                if spot.estimated:
                    notes.append("position estimated")
                lines.append(
                    f"  {spot.label}: ({spot.x:g}, {spot.y:g}, {spot.z:g}) "
                    f"{spot.entity or '-'}"
                    + (f" [{'; '.join(notes)}]" if notes else "")
                )
        return "\n".join(lines)


def floor_area(outline: list[list[float]]) -> float:
    """The area inside an outline, in square metres."""
    twice = sum(
        x1 * y2 - x2 * y1
        for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1], strict=True)
    )
    return abs(twice) / 2


def is_rectangle(outline: list[list[float]]) -> bool:
    """Whether an outline is a rectangle with level and upright walls."""
    xs = {round(p[0], 3) for p in outline}
    ys = {round(p[1], 3) for p in outline}
    return len(outline) == 4 and len(xs) == 2 and len(ys) == 2


def name_point(outline: list[list[float]], drop: float = 0.3) -> tuple[float, float]:
    """Where to write a room's name: inside it, near its top wall.

    The middle of the corners can be outside a room that is not a rectangle.
    This looks along a level line a little below the top wall and takes the
    middle of the widest stretch of floor on it.
    """
    ys = [p[1] for p in outline]
    y = min(ys) + min(drop, (max(ys) - min(ys)) / 2)
    crossings = sorted(
        (x2 - x1) * (y - y1) / (y2 - y1) + x1
        for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1], strict=True)
        if (y1 > y) != (y2 > y)
    )
    spans = list(zip(crossings[::2], crossings[1::2], strict=False))
    if not spans:
        return (sum(p[0] for p in outline) / len(outline), y)
    left, right = max(spans, key=lambda span: span[1] - span[0])
    return ((left + right) / 2, y)


def _inside(at: list[float], outline: list[list[float]] | None) -> bool:
    """Whether a point is inside a room outline (even-odd rule)."""
    if not outline:
        return False
    x, y = at[0], at[1]
    inside = False
    for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1], strict=True):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


# ---- Changing a layout -----------------------------------------------------


def _checked(doc: dict[str, Any]) -> dict[str, Any]:
    problems = validate_layout(doc)
    if problems:
        raise LayoutError(problems)
    return doc


def _floor(doc: dict[str, Any], floor_id: str | None, create: bool) -> dict[str, Any]:
    floors = doc.setdefault("floors", [])
    if floor_id is None:
        if len(floors) == 1:
            return floors[0]
        if not floors and create:
            floor_id = "ground"
        else:
            raise LayoutError(
                ["say which `floor`: " + ", ".join(f["id"] for f in floors)]
            )
    for floor in floors:
        if floor.get("id") == floor_id:
            return floor
    if not create:
        raise LayoutError([f"no floor called `{floor_id}` in the layout"])
    floor = {"id": floor_id, "rooms": [], "anchors": [], "fixtures": []}
    floors.append(floor)
    return floor


def _find(doc: dict[str, Any], kind: str, ident: str) -> tuple[dict, dict] | None:
    for floor in doc.get("floors") or []:
        for item in floor.get(kind) or []:
            if item.get("id") == ident:
                return floor, item
    return None


def _upsert(
    doc: dict[str, Any],
    kind: str,
    ident: str,
    fields: dict[str, Any],
    floor_id: str | None,
) -> dict[str, Any]:
    doc = copy.deepcopy(doc)
    found = _find(doc, kind, ident)
    if found:
        floor, item = found
        if floor_id is not None and floor["id"] != floor_id:
            raise LayoutError(
                [f"`{ident}` is on floor `{floor['id']}`; remove it to move floors"]
            )
    else:
        floor = _floor(doc, floor_id, create=kind == "rooms")
        item = {"id": ident}
        floor.setdefault(kind, []).append(item)
    for key, value in fields.items():
        if value is None:
            item.pop(key, None)
        else:
            item[key] = value
    return doc


def set_room(
    doc: dict[str, Any], room_id: str, floor: str | None = None, **fields: Any
) -> dict[str, Any]:
    """Add a room, or change one. A field given as None is removed."""
    return _checked(_upsert(doc, "rooms", room_id, fields, floor))


def set_anchor(
    doc: dict[str, Any], anchor_id: str, floor: str | None = None, **fields: Any
) -> dict[str, Any]:
    """Add an anchor (a place scenes aim at), or move or change one."""
    if floor is None and not _find(doc, "anchors", anchor_id):
        found = _find(doc, "rooms", fields.get("room") or "")
        floor = found[0]["id"] if found else None
    return _checked(_upsert(doc, "anchors", anchor_id, fields, floor))


def set_fixture(
    doc: dict[str, Any], fixture_id: str, floor: str | None = None, **fields: Any
) -> dict[str, Any]:
    """Add a fixture, or change one. `lights` replaces all of its lights."""
    if floor is None and not _find(doc, "fixtures", fixture_id):
        found = _find(doc, "rooms", fields.get("room") or "")
        floor = found[0]["id"] if found else None
    return _checked(_upsert(doc, "fixtures", fixture_id, fields, floor))


def _find_light(doc: dict[str, Any], label: str) -> tuple[dict, int]:
    for floor in doc.get("floors") or []:
        for fixture in floor.get("fixtures") or []:
            for index, light in enumerate(fixture.get("lights") or []):
                names = {light.get("label") or default_label(fixture, index)}
                if light.get("entity"):
                    names.add(light["entity"])
                if label in names:
                    return fixture, index
    raise LayoutError([f"no spot called `{label}` in the layout"])


def set_light(
    doc: dict[str, Any],
    label: str | None = None,
    fixture: str | None = None,
    new_label: str | None = None,
    **fields: Any,
) -> dict[str, Any]:
    """Move or describe a spot, or add one to a fixture.

    With `label` (a spot's label, or the entity at it) the spot is changed.
    With `fixture` and no `label` a new spot is added to the end of that
    fixture, and needs `at`. A field given as None is removed, except
    `entity`, where None means no bulb is matched. `new_label` renames it.
    """
    doc = copy.deepcopy(doc)
    if label is not None:
        owner, index = _find_light(doc, label)
        light = owner["lights"][index]
    elif fixture is not None:
        found = _find(doc, "fixtures", fixture)
        if not found:
            raise LayoutError([f"no fixture called `{fixture}` in the layout"])
        light = {"entity": None}
        found[1].setdefault("lights", []).append(light)
    else:
        raise LayoutError(["say which spot (`label`) or which `fixture` to add to"])
    for key, value in fields.items():
        if value is None and key != "entity":
            light.pop(key, None)
        else:
            light[key] = value
    if new_label is not None:
        light["label"] = new_label
    return _checked(doc)


def merge_floors(doc: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Bring another layout document's floors into this one.

    A floor that is in both is replaced by the incoming one; a new floor is
    added after the others; floors the incoming document does not mention
    are kept. This is how a scan of one storey joins a home that is already
    set up.
    """
    problems = validate_layout(incoming)
    if problems:
        raise LayoutError(problems)
    doc = copy.deepcopy(doc)
    doc.setdefault("version", incoming["version"])
    floors = doc.setdefault("floors", [])
    for floor in copy.deepcopy(incoming["floors"]):
        for index, existing in enumerate(floors):
            if existing.get("id") == floor["id"]:
                floors[index] = floor
                break
        else:
            floors.append(floor)
    return _checked(doc)


def match_bulbs(
    doc: dict[str, Any], fixture_id: str, entities: list[str | None]
) -> dict[str, Any]:
    """Say which bulb is at each spot of a fixture, in the fixture's order.

    An entity that was at another spot leaves it. None leaves a spot waiting.
    """
    doc = copy.deepcopy(doc)
    found = _find(doc, "fixtures", fixture_id)
    if not found:
        raise LayoutError([f"no fixture called `{fixture_id}` in the layout"])
    lights = found[1].get("lights") or []
    if len(entities) != len(lights):
        raise LayoutError(
            [
                f"fixture `{fixture_id}` has {len(lights)} spots, "
                f"but {len(entities)} bulbs were given"
            ]
        )
    given = {entity for entity in entities if entity}
    for floor in doc["floors"]:
        for fixture in floor.get("fixtures") or []:
            for light in fixture.get("lights") or []:
                if light.get("entity") in given:
                    light["entity"] = None
    for light, entity in zip(lights, entities, strict=True):
        light["entity"] = entity
    return _checked(doc)


def remove(doc: dict[str, Any], kind: str, ident: str) -> dict[str, Any]:
    """Remove a room, anchor, fixture or light (by label) from the layout."""
    doc = copy.deepcopy(doc)
    if kind == "light":
        fixture, index = _find_light(doc, ident)
        del fixture["lights"][index]
        return _checked(doc)
    plural = {"room": "rooms", "anchor": "anchors", "fixture": "fixtures"}.get(kind)
    if plural is None:
        raise LayoutError(["can remove a room, anchor, fixture or light"])
    found = _find(doc, plural, ident)
    if not found:
        raise LayoutError([f"no {kind} called `{ident}` in the layout"])
    found[0][plural].remove(found[1])
    return _checked(doc)


def guess_role(fixture_id: str, name: str = "", mount: str | None = None) -> str:
    """A first guess at what a light is for, from what it is called.

    Only a starting point: the person is asked, and the answer is stored.
    """
    text = f"{fixture_id} {name}".lower()
    for role, words in (
        ("task", ("desk", "reading", "counter", "island", "vanity", "workbench")),
        ("ambient", ("strip", "cove", "backlight", "bias", "glow")),
        ("accent", ("picture", "shelf", "spot", "art", "plant")),
        ("decorative", ("chandelier", "string", "fairy", "tree", "neon")),
    ):
        if any(word in text for word in words):
            return role
    if mount in ("table", "floor"):
        return "ambient"
    return DEFAULT_ROLE
