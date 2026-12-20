"""The palette, the labelled drawing, and the example house's upkeep."""

import ast
import importlib.util
from pathlib import Path

import pytest

from custom_components.lightstage import palette as pal
from custom_components.lightstage.compiler import compile_scene
from custom_components.lightstage.drawing import draw_layout
from custom_components.lightstage.example import EXAMPLE_LAYOUT, EXAMPLE_SCENES
from custom_components.lightstage.layout import set_light

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = ROOT / "custom_components" / "lightstage"
PURE = (
    "layout.py", "palette.py", "compiler.py", "drawing.py", "example.py",
    "reference.py",
)  # fmt: skip


def test_starter_palette_is_sound():
    assert pal.validate_palette(pal.STARTER_PALETTE) == []
    assert len({hs for _, hs in pal.IDENTIFY_COLOURS}) == len(pal.IDENTIFY_COLOURS)


@pytest.mark.parametrize(
    ("palette", "expected"),
    [
        ([], "must be a mapping"),
        ({"red": {}}, "colour `red`: needs"),
        ({"red": {"hs": [0, 100], "kelvin": 2700}}, "colour `red`: needs"),
        ({"red": {"hs": [400, 100]}}, "`hs` is"),
        ({"white": {"kelvin": 300}}, "`kelvin` is"),
        ({"red": {"hs": [0, 100], "level": 3}}, "has only"),
        ({"off": {"hs": [0, 0]}}, "`off` is not a colour name"),
    ],
)
def test_palette_problems(palette, expected):
    assert any(expected in p for p in pal.validate_palette(palette))


def test_colour_arithmetic():
    # Warm whites are orange, cool whites barely blue.
    hue, saturation = pal.kelvin_to_hs(2200)
    assert 20 < hue < 40 and saturation > 60
    hue, saturation = pal.kelvin_to_hs(6500)
    assert saturation < 5
    assert pal.kelvin_to_hs(9000)[0] > 180
    assert pal.hs_to_rgb((0, 100)) == (255, 0, 0)
    assert pal.hs_to_rgb((120, 50)) == (128, 255, 128)
    # The short way round: 350 to 10 passes 0, not 180.
    assert pal.mix_hs((350, 100), (10, 100), 0.5) == (0.0, 100.0)
    # Mixing with a white (no saturation) keeps the other's hue.
    assert pal.mix_hs((0, 0), (200, 100), 0.5) == (200.0, 50.0)
    assert pal.mix_kelvin(2000, 6000, 0.5) == 3000
    assert pal.mix_kelvin(2700, 2700, 0.3) == 2700


def test_drawing_labels_every_spot():
    svg = draw_layout(EXAMPLE_LAYOUT, title="Example <house>")
    assert svg.startswith("<svg ") and svg.endswith("</svg>")
    assert "<title>Example &lt;house&gt;</title>" in svg
    for label in ("chandelier/1", "island_pendants/3", "tv_strip", "bedside_left"):
        assert f"<title>{label}</title>" in svg
    # Close-set lights carry their number; the fixture is named once.
    assert svg.count(">chandelier</text>") == 1 and svg.count(">6</text>") == 1
    assert ">bedside_left</text>" in svg
    assert "Floor ground" in svg and "Floor upper" in svg
    assert svg.count('class="spot') == 23
    # No bulb yet, and placed by eye.
    assert 'class="spot waiting estimated" fill="#ffffff"' in svg
    assert ">sofa</text>" in svg and 'class="strip"' in svg


def test_drawing_writes_a_chosen_label_in_full():
    doc = set_light(EXAMPLE_LAYOUT, "chandelier/2", new_label="K2")
    doc = set_light(doc, "reading_lamp", new_label="the lamp by the sofa")
    svg = draw_layout(doc)
    assert ">K2</text>" in svg and ">the lamp by the sofa</text>" in svg


def test_drawing_shows_a_frame():
    compiled = compile_scene(
        EXAMPLE_SCENES["carousel"], EXAMPLE_LAYOUT, pal.STARTER_PALETTE
    )
    paints = {e: p.as_dict() for e, p in compiled.frames[0].items()}
    paints["light.example_hall_light"] = {"brightness": 0}
    paints["light.example_bedside_left"] = {"brightness": 9, "kelvin": 2200}
    paints["light.example_bedside_right"] = {"brightness": 9}
    svg = draw_layout(EXAMPLE_LAYOUT, paints)
    assert svg.count('fill="#e4e4e0"') == 12  # not set by this frame
    assert 'fill="#222"' in svg and svg.count('fill="#ffffff"') == 2
    # Lights the frame does not set are shown as not set.
    assert svg.count("unpainted") == 12


def test_example_copy_is_in_step_with_examples_folder():
    """examples/ is written by hand; the integration ships a generated copy."""
    spec = importlib.util.spec_from_file_location(
        "sync_example", ROOT / "scripts" / "sync_example.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    assert (PACKAGE / "example.py").read_text() == module.build(), (
        "run scripts/sync_example.py"
    )


@pytest.mark.parametrize("name", PURE)
def test_the_core_does_not_import_home_assistant(name):
    """The layout, compiler and drawing must be usable outside Home Assistant."""
    tree = ast.parse((PACKAGE / name).read_text())
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            modules = [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom):
            modules = [node.module or ""] if node.level == 0 else []
        else:
            continue
        for module in modules:
            assert module.split(".")[0] in {
                "__future__", "colorsys", "copy", "dataclasses", "html", "math",
                "re", "typing",
            }, f"{name} imports {module}"  # fmt: skip
