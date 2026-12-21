"""The scan tool, on a made-up room built in the test.

The room is an L, because rooms are not always rectangles. It is turned 20
degrees and moved away from the origin, as a real scan is, with the floor at
an arbitrary height. Its ceiling has four lights and a streak of glare.
"""

from __future__ import annotations

import io
import json
import math
import struct

import numpy as np
import pytest
from lightstage_scan.__main__ import main
from lightstage_scan.draft import draft_layout
from lightstage_scan.glb import ScanError, read_glb
from lightstage_scan.shapes import find_lights, find_outline
from lightstage_scan.views import find_frame, render
from PIL import Image

from custom_components.lightstage.layout import Layout, validate_layout

# The room, in metres: a wide top and a leg going down on the right.
ELL = [[0, 0], [6, 0], [6, 5], [4, 5], [4, 3], [0, 3]]
SLABS = [(0, 0, 6, 3), (4, 3, 6, 5)]
HEIGHT = 2.5
LIGHTS = [(1.0, 1.0), (3.0, 1.0), (5.0, 1.0), (5.0, 4.0)]
GLARE = (1.0, 2.2, 2.5, 2.3)
FLOOR_AT = 10.0
TURN = math.radians(20)
SCALE = 0.02


def _ceiling_picture() -> bytes:
    """The ceiling's texture, a centimetre to a pixel."""
    picture = np.full((500, 600, 3), 190, np.uint8)
    rows, cols = np.mgrid[0:500, 0:600]
    for x, y in LIGHTS:
        picture[(cols - x * 100) ** 2 + (rows - y * 100) ** 2 <= 6**2] = 255
    left, top, right, bottom = GLARE
    picture[int(top * 100) : int(bottom * 100), int(left * 100) : int(right * 100)] = (
        255
    )
    out = io.BytesIO()
    Image.fromarray(picture).save(out, "PNG")
    return out.getvalue()


def _quad(a, b, c, d):
    """Two triangles for a four-cornered face."""
    return [a, b, c, a, c, d]


def build_glb(compressed: bool = False) -> bytes:
    """A .glb of the room: a textured ceiling, and the rest in plain colours."""
    top = []  # the ceiling: positions and where each is on the texture
    top_uv = []
    for left, up, right, down in SLABS:
        corners = [(left, up), (right, up), (right, down), (left, down)]
        top += _quad(*[(x, HEIGHT, y) for x, y in corners])
        top_uv += _quad(*[(x / 6, y / 5) for x, y in corners])
    rest = []  # everything else: positions and a colour for each
    tints = []

    def face(corners, tint):
        rest.extend(_quad(*corners))
        tints.extend([tint] * 6)

    for left, up, right, down in SLABS:
        face(
            [(left, 0, up), (right, 0, up), (right, 0, down), (left, 0, down)],
            (0.5, 0.35, 0.2),
        )
    for (x1, y1), (x2, y2) in zip(ELL, ELL[1:] + ELL[:1], strict=True):
        face(
            [(x1, 0, y1), (x2, 0, y2), (x2, HEIGHT, y2), (x1, HEIGHT, y1)],
            (0.8, 0.8, 0.78),
        )
    # A table, to stand on the floor.
    face(
        [(2, 0.75, 1.5), (3, 0.75, 1.5), (3, 0.75, 2.5), (2, 0.75, 2.5)],
        (0.3, 0.2, 0.1),
    )

    chunks = []

    def view(data: bytes) -> int:
        offset = sum(len(c) for c in chunks)
        chunks.append(data + b"\0" * (-len(data) % 4))
        views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(data)})
        return len(views) - 1

    views: list[dict] = []
    accessors = []

    def accessor(values, kind: str) -> int:
        array = np.asarray(values, np.float32)
        entry = {
            "bufferView": view(array.tobytes()),
            "componentType": 5126,
            "count": len(array),
            "type": kind,
        }
        if kind == "VEC3":
            entry["min"] = array.min(axis=0).tolist()
            entry["max"] = array.max(axis=0).tolist()
        accessors.append(entry)
        return len(accessors) - 1

    primitives = [
        {
            "attributes": {
                "POSITION": accessor(top, "VEC3"),
                "TEXCOORD_0": accessor(top_uv, "VEC2"),
            },
            "material": 0,
        },
        {
            "attributes": {
                "POSITION": accessor(rest, "VEC3"),
                "COLOR_0": accessor(tints, "VEC3"),
            }
        },
    ]
    picture = view(_ceiling_picture())
    doc = {
        "asset": {"version": "2.0"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        # Turned about the up axis and moved, as a scan is.
        "nodes": [
            {
                "mesh": 0,
                "rotation": [0, math.sin(TURN / 2), 0, math.cos(TURN / 2)],
                "translation": [-3.0, FLOOR_AT, 7.0],
            }
        ],
        "meshes": [{"primitives": primitives}],
        "materials": [{"pbrMetallicRoughness": {"baseColorTexture": {"index": 0}}}],
        "textures": [{"source": 0}],
        "images": [{"bufferView": picture, "mimeType": "image/png"}],
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": sum(len(c) for c in chunks)}],
    }
    if compressed:
        doc["extensionsRequired"] = ["KHR_draco_mesh_compression"]
    text = json.dumps(doc).encode()
    text += b" " * (-len(text) % 4)
    binary = b"".join(chunks)
    body = (
        struct.pack("<I4s", len(text), b"JSON") + text
        + struct.pack("<I4s", len(binary), b"BIN\0") + binary
    )  # fmt: skip
    return b"glTF" + struct.pack("<II", 2, 12 + len(body)) + body


@pytest.fixture(scope="module")
def scan(tmp_path_factory):
    path = tmp_path_factory.mktemp("scan") / "room.glb"
    path.write_bytes(build_glb())
    return path


@pytest.fixture(scope="module")
def result(scan):
    parts = read_glb(scan)
    frame = find_frame(parts)
    views = render(parts, frame, SCALE)
    return parts, frame, views


def test_the_mesh_is_read_where_the_file_puts_it(scan):
    parts = read_glb(scan)
    assert len(parts) == 2
    ceiling, rest = parts
    assert ceiling.texture is not None and ceiling.texture.shape == (500, 600, 3)
    assert ceiling.uv is not None and rest.uv is None and rest.colours is not None
    assert len(ceiling.corners) == 4 and len(rest.corners) == 2 * (2 + 6 + 1)
    # The node's move is applied: the floor is at its height in the file.
    assert rest.corners[:, :, 1].min() == pytest.approx(FLOOR_AT)


def test_floor_ceiling_and_the_way_the_walls_run_are_found(result):
    _, frame, _ = result
    assert frame.floor == pytest.approx(FLOOR_AT, abs=0.01)
    assert frame.height == pytest.approx(HEIGHT, abs=0.01)
    # The turn is undone, so the plan is the room's own 6 by 5 metres.
    assert frame.width == pytest.approx(6.0, abs=0.03)
    assert frame.depth == pytest.approx(5.0, abs=0.03)


def test_the_pictures_show_the_room(result):
    _, _, views = result
    assert set(views) == {"ceiling", "below-ceiling", "floor", "walls"}
    ceiling, floor = views["ceiling"], views["floor"]

    def at(view, x, y):
        return view.colour[round(y / SCALE), round(x / SCALE)], view.seen[
            round(y / SCALE), round(x / SCALE)
        ]

    colour, seen = at(ceiling, 3.0, 1.0)
    assert seen and colour.min() == 255  # a light
    colour, seen = at(ceiling, 2.0, 0.5)
    assert seen and colour.tolist() == [190, 190, 190]  # plain ceiling
    # The notch of the L is not part of the room.
    assert not at(ceiling, 2.0, 4.0)[1] and not at(floor, 2.0, 4.0)[1]
    # The floor, and the table standing on it.
    assert floor.height[round(0.5 / SCALE), round(0.5 / SCALE)] == pytest.approx(
        0, abs=0.01
    )
    assert floor.height[round(2.0 / SCALE), round(2.5 / SCALE)] == pytest.approx(
        0.75, abs=0.01
    )
    # A wall is dark on the walls picture; the middle of the room is not.
    walls = views["walls"].colour[..., 0]
    assert walls[round(1.5 / SCALE), 0:3].min() < 80
    assert walls[round(1.5 / SCALE), round(3.0 / SCALE)] == 255


def test_lights_are_proposed_and_glare_is_set_aside(result):
    _, _, views = result
    patches = find_lights(views["ceiling"], SCALE)
    lights = [p for p in patches if p.light]
    assert [p.label for p in lights] == ["L1", "L2", "L3", "L4"]
    for patch, (x, y) in zip(lights, LIGHTS, strict=True):
        assert (patch.x, patch.y) == pytest.approx((x, y), abs=0.03)
        assert patch.across == pytest.approx(0.12, abs=0.03)
    (glare,) = [p for p in patches if not p.light]
    assert glare.label == "X1" and "long" in glare.why
    assert (glare.x, glare.y) == pytest.approx((1.75, 2.25), abs=0.03)


def test_a_washed_out_ceiling_proposes_nothing(result):
    _, _, views = result
    assert find_lights(views["ceiling"], SCALE, bright=150) == []


def test_the_outline_keeps_the_rooms_shape(result):
    _, _, views = result
    outline = find_outline(views["ceiling"], SCALE)
    assert len(outline) == 6
    # The same six corners, wherever the outline starts.
    for corner in ELL:
        nearest = min(math.dist(corner, found) for found in outline)
        assert nearest < 0.08, (corner, outline)


def test_the_draft_is_a_sound_layout(result):
    _, frame, views = result
    patches = find_lights(views["ceiling"], SCALE)
    outline = find_outline(views["ceiling"], SCALE)
    doc = draft_layout(frame, outline, patches)
    assert validate_layout(doc) == []
    layout = Layout(doc)
    assert [s.label for s in layout.spots] == ["l1", "l2", "l3", "l4"]
    assert all(
        s.entity is None and s.z == pytest.approx(HEIGHT, abs=0.01)
        for s in layout.spots
    )
    assert layout.rooms["scan"]["height"] == pytest.approx(HEIGHT, abs=0.01)
    # A scan with no outline and no lights is still a sound layout.
    assert validate_layout(draft_layout(frame, [], [])) == []


def test_the_command_writes_everything(scan, tmp_path, capsys):
    out = tmp_path / "out"
    assert main(["mesh", str(scan), "--out", str(out), "--scale", str(SCALE)]) == 0
    said = capsys.readouterr().out
    assert "Proposed 4 lights (L1 to L4)." in said
    assert "X1 at (1.7" in said and "Keep them private" in said
    assert "50 pixels of it are one metre" in said
    names = {p.name for p in out.iterdir()}
    assert {
        "labelled.png",
        "layout.yaml",
        "crops",
        "walls.png",
        "ceiling-height.png",
    } <= names
    assert {p.name for p in (out / "crops").iterdir()} == {
        f"L{n}.png" for n in range(1, 5)
    } | {"X1.png"}
    text = (out / "layout.yaml").read_text()
    assert text.startswith("# A draft layout from a 3D scan")
    import yaml

    assert validate_layout(yaml.safe_load(text)) == []
    # Heights are millimetres above the floor, plus one; 0 is nothing there.
    heights = np.asarray(Image.open(out / "ceiling-height.png"))
    assert heights[round(1.0 / SCALE), round(1.0 / SCALE)] == pytest.approx(
        2501, abs=10
    )
    assert heights[round(4.0 / SCALE), round(2.0 / SCALE)] == 0


def test_what_cannot_be_read_is_refused_in_words(tmp_path, capsys):
    not_a_scan = tmp_path / "notes.glb"
    not_a_scan.write_text("not a scan")
    with pytest.raises(ScanError, match="not a .glb file"):
        read_glb(not_a_scan)
    packed = tmp_path / "packed.glb"
    packed.write_bytes(build_glb(compressed=True))
    assert main(["mesh", str(packed), "--out", str(tmp_path / "o")]) == 1
    assert "without mesh compression" in capsys.readouterr().err
    assert not (tmp_path / "o").exists()


def test_a_light_with_a_speck_for_a_heart_is_judged_by_its_glow():
    """What the first real scan showed: lights caught at an angle."""
    from lightstage_scan.shapes import find_lights
    from lightstage_scan.views import View

    colour = np.full((300, 300, 3), 150, np.uint8)
    ys, xs = np.mgrid[0:300, 0:300]
    # A round glow 14 cm across with a ragged near-white heart of a few specks.
    colour[np.hypot(xs - 80, ys - 80) < 7] = 232
    for x, y in (
        (79, 79),
        (80, 79),
        (82, 80),
        (80, 82),
        (81, 81),
        (78, 81),
        (79, 80),
        (81, 79),
    ):
        colour[y, x] = 250
    # A streak of glare, glow and all, and a glow with no heart at all.
    colour[200:204, 100:160] = 232
    colour[201:203, 110:150] = 250
    colour[np.hypot(xs - 220, ys - 80) < 7] = 232
    view = View(colour, np.zeros((300, 300), np.float32))
    patches = find_lights(view, 0.01)
    assert [(p.label, p.x, p.y) for p in patches if p.light] == [("L1", 0.81, 0.81)]
    (streak,) = [p for p in patches if not p.light]
    assert streak.why.startswith("long")
