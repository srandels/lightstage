"""The RoomPlan importer, on a made-up export built in the test.

The export has the shape real ones have (version 2): a flat `transform` of
16 numbers by column, the floor's outline in the floor's own plane, and
categories as one-key mappings. The room is an L, turned 20 degrees.
"""

from __future__ import annotations

import json
import math

import pytest
import yaml
from lightstage_scan.__main__ import main
from lightstage_scan.glb import ScanError
from lightstage_scan.roomplan import read_roomplan, roomplan_layout

from custom_components.lightstage.layout import Layout, validate_layout

# The room on its own plan, in metres: x right, y down the picture.
ELL = [[0, 0], [6, 0], [6, 5], [4, 5], [4, 3], [0, 3]]
HEIGHT = 2.6
TURN = math.radians(20)
MOVE = (-3.0, 7.0)
FLOOR_AT = -1.2


def _world(x: float, y: float) -> tuple[float, float]:
    """A point of the plan where the scan has it: turned and moved."""
    cos, sin = math.cos(TURN), math.sin(TURN)
    return x * cos - y * sin + MOVE[0], x * sin + y * cos + MOVE[1]


def _upright(x: float, y: float, facing: float, up: float) -> list[float]:
    """The transform of something standing at a plan point, by column."""
    wx, wz = _world(x, y)
    angle = facing + TURN
    cos, sin = math.cos(angle), math.sin(angle)
    # Its own x runs along the plan; its own y is up.
    return [cos, 0, sin, 0, 0, 1, 0, 0, -sin, 0, cos, 0, wx, up, wz, 1]


def _surface(kind, x, y, facing, wide, tall, up, **more):  # noqa: PLR0917
    category = {kind: {"isOpen": False}} if kind == "door" else {kind: {}}
    return {
        "identifier": f"{kind}-{x}-{y}",
        "parentIdentifier": None,
        "category": category,
        "confidence": {"high": {}},
        "story": more.pop("story", 0),
        "dimensions": [wide, tall, 0],
        "transform": _upright(x, y, facing, up),
        "completedEdges": [],
        "polygonCorners": [],
        "curve": None,
        **more,
    }


def captured_room(outline=ELL, label="livingRoom", story=0, with_floor=True):
    walls = []
    for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1], strict=True):
        walls.append(
            _surface(
                "wall", (x1 + x2) / 2, (y1 + y2) / 2, math.atan2(y2 - y1, x2 - x1),
                math.dist((x1, y1), (x2, y2)), HEIGHT, FLOOR_AT + HEIGHT / 2,
                story=story,
            )
        )  # fmt: skip
    # The floor lies flat: its own x and y are the plan's, its own z is up.
    # Its corners are measured from its middle, as RoomPlan gives them.
    middle = (3.0, 2.5)
    wx, wz = _world(*middle)
    cos, sin = math.cos(TURN), math.sin(TURN)
    floor = {
        "identifier": "floor",
        "parentIdentifier": None,
        "category": {"floor": {}},
        "confidence": {"high": {}},
        "story": story,
        "dimensions": [6, 5, 0],
        "transform": [cos, 0, sin, 0, -sin, 0, cos, 0, 0, 1, 0, 0, wx, FLOOR_AT, wz, 1],
        "completedEdges": [],
        "polygonCorners": [[x - middle[0], y - middle[1], 1e-7] for x, y in outline],
        "curve": None,
    }
    sofa = _surface("sofa", 1.5, 2.4, 0, 2.0, 0.8, FLOOR_AT + 0.4)
    sofa["dimensions"] = [2.0, 0.8, 0.9]
    sofa["attributes"] = {"SofaType": "rectangular"}
    for key in ("completedEdges", "polygonCorners", "curve"):
        del sofa[key]
    return {
        "version": 2,
        "story": story,
        "coreModel": "AAAA",
        "walls": walls,
        "doors": [_surface("door", 5.0, 5.0, 0, 0.9, 2.0, FLOOR_AT + 1.0)],
        "windows": [
            _surface("window", 2.0, 0.0, 0, 1.2, 1.1, FLOOR_AT + 1.5),
            _surface("window", 4.5, 0.0, 0, 1.2, 1.1, FLOOR_AT + 1.5),
        ],
        "openings": [],
        "floors": [floor] if with_floor else [],
        "objects": [sofa],
        "sections": [{"label": label, "story": story, "center": [0, 0, 0]}],
    }


def _close(outline, wanted, within=0.02):
    assert len(outline) == len(wanted), outline
    for corner in wanted:
        assert min(math.dist(corner, found) for found in outline) < within, (
            corner,
            outline,
        )


def test_a_room_keeps_its_shape_and_is_squared_to_the_plan():
    doc, notes = roomplan_layout([captured_room()])
    assert validate_layout(doc) == [] and notes == []
    (floor,) = doc["floors"]
    (room,) = floor["rooms"]
    assert room["id"] == "living_room" and room["height"] == 2.6
    # The 20 degree turn is undone and the corner of the plan is the origin.
    _close(room["outline"], ELL)


def test_doors_windows_and_furniture_become_anchors():
    doc, _ = roomplan_layout([captured_room()])
    anchors = {a["id"]: a for a in doc["floors"][0]["anchors"]}
    assert set(anchors) == {"door", "window", "window_2", "sofa"}
    assert anchors["sofa"]["at"] == pytest.approx([1.5, 2.4], abs=0.02)
    assert anchors["window_2"]["at"] == pytest.approx([4.5, 0.0], abs=0.02)
    assert anchors["door"]["room"] == "living_room"
    assert "fixtures" not in doc["floors"][0]  # RoomPlan sees no lights
    assert Layout(doc).describe_room("living_room").count("Not a rectangle") == 1


def test_without_a_floor_the_walls_give_the_outline():
    doc, _ = roomplan_layout([captured_room(with_floor=False)])
    _close(doc["floors"][0]["rooms"][0]["outline"], ELL)


def test_a_structure_of_rooms_shares_one_plan():
    kitchen = [[6, 0], [9, 0], [9, 5], [6, 5]]
    rooms = [captured_room(), captured_room(kitchen, "kitchen")]
    doc, _ = roomplan_layout(rooms)
    assert validate_layout(doc) == []
    by_id = {room["id"]: room for room in doc["floors"][0]["rooms"]}
    _close(by_id["living_room"]["outline"], ELL)
    _close(by_id["kitchen"]["outline"], kitchen)
    # Two rooms on two storeys are two floors.
    doc, _ = roomplan_layout([captured_room(), captured_room(label="bedroom", story=1)])
    assert [f["id"] for f in doc["floors"]] == ["ground_1", "ground_2"]
    assert validate_layout(doc) == []


def test_rooms_nobody_named_and_ceilings_that_slope():
    room = captured_room(label="unidentified")
    room["walls"][0]["dimensions"][1] = 3.4
    doc, notes = roomplan_layout(
        [room, captured_room([[6, 0], [9, 0], [9, 5], [6, 5]], "unidentified")]
    )
    assert [r["id"] for r in doc["floors"][0]["rooms"]] == ["room", "room_2"]
    assert any("not level (2.60 to 3.40 m)" in note for note in notes)


def test_the_command_reads_a_room_or_a_structure(tmp_path, capsys):
    one = tmp_path / "Room.json"
    one.write_text(json.dumps(captured_room()))
    assert main(["roomplan", str(one), "--out", str(tmp_path / "a")]) == 0
    said = capsys.readouterr().out
    assert "living_room on floor ground: 6 corners, ceiling 2.6 m" in said
    assert "Bring in a layout file" in said
    text = (tmp_path / "a" / "layout.yaml").read_text()
    assert text.startswith("# A draft layout from an Apple RoomPlan scan")
    assert validate_layout(yaml.safe_load(text)) == []
    # A CapturedStructure holds its rooms under `rooms`.
    many = tmp_path / "Structure.json"
    many.write_text(json.dumps({"version": 2, "rooms": [captured_room()], "walls": []}))
    assert len(read_roomplan(many)) == 1


def test_what_is_not_an_export_is_refused_in_words(tmp_path, capsys):
    other = tmp_path / "other.json"
    other.write_text('{"hello": 1}')
    with pytest.raises(ScanError, match="not a RoomPlan export"):
        read_roomplan(other)
    other.write_text("not json")
    assert main(["roomplan", str(other), "--out", str(tmp_path / "o")]) == 1
    assert "cannot be read as JSON" in capsys.readouterr().err
