"""The written parts stay true to the code."""

import re
from pathlib import Path

import yaml

from custom_components.lightstage.compiler import compile_scene
from custom_components.lightstage.drawing import draw_layout
from custom_components.lightstage.example import EXAMPLE_LAYOUT, EXAMPLE_SCENES
from custom_components.lightstage.operations import BY_NAME, OPERATIONS
from custom_components.lightstage.palette import STARTER_PALETTE

ROOT = Path(__file__).resolve().parent.parent


def test_readme_scene_compiles_and_counts_are_right():
    readme = (ROOT / "README.md").read_text()
    scene = yaml.safe_load(
        re.search(r"```yaml\n(name: Evening.*?)```", readme, re.S)[1]
    )
    assert compile_scene(scene, EXAMPLE_LAYOUT, STARTER_PALETTE).ok
    assert f"{len(OPERATIONS)} actions" in readme
    for name in re.findall(r"lightstage\.([a-z_]+)", readme):
        assert name in BY_NAME, name


def test_skill_names_real_tools():
    skill = (ROOT / "skills" / "lightstage" / "SKILL.md").read_text()
    front = yaml.safe_load(skill.split("---")[1])
    assert front["name"] == "lightstage" and len(front["description"]) > 80
    named = set(re.findall(r"`([a-z]+_[a-z_]+)`", skill)) - {
        "did_not_answer",
        "not_as_asked",
    }
    assert named <= set(BY_NAME), named - set(BY_NAME)
    # The ones the method cannot do without.
    for name in ("identify", "match_bulbs", "check_scene", "play_scene", "draw_layout"):
        assert f"`{name}`" in skill


def test_pictures_in_the_docs_are_current():
    compiled = compile_scene(EXAMPLE_SCENES["evening"], EXAMPLE_LAYOUT, STARTER_PALETTE)
    paints = {e: p.as_dict() for e, p in compiled.frames[0].items()}
    images = ROOT / "docs" / "images"
    assert (images / "example-house.svg").read_text() == draw_layout(
        EXAMPLE_LAYOUT, title="The example house"
    )
    assert (images / "example-evening.svg").read_text() == draw_layout(
        EXAMPLE_LAYOUT, paints, title="Evening on the example house"
    )


def test_reference_names_every_key_the_code_accepts():
    """What an agent reads through `formats` must not fall behind the formats."""
    from custom_components.lightstage import compiler, layout, reference

    for key in compiler._SCENE_KEYS | compiler._LAYER_KEYS | compiler._WHERE_KEYS:
        assert re.search(rf"\b{key}\b", reference.SCENE_FORMAT), key
    for keys in (
        layout._FLOOR_KEYS,
        layout._ROOM_KEYS,
        layout._ANCHOR_KEYS,
        layout._FIXTURE_KEYS,
        layout._LIGHT_KEYS,
        layout._QUIRK_KEYS,
    ):
        for key in keys:
            assert re.search(rf"\b{key}\b", reference.LAYOUT_FORMAT), key
    for word in (*layout.ROLES, *layout.MOUNTS, *layout.BEAMS, *layout.SHAPES):
        assert word in reference.LAYOUT_FORMAT, word
    # And the scene example in it is a real scene.
    example = "name: Evening" + reference.SCENE_FORMAT.split("name: Evening")[1]
    example = example.split("\nwhere (")[0].replace("{...}", "{room: living}")
    example = example.replace("order: ...", "order: listed")
    scene = yaml.safe_load(example)
    assert compile_scene(
        {**scene, "description": "x"}, EXAMPLE_LAYOUT, STARTER_PALETTE
    ).ok
