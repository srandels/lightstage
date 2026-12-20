"""The scene compiler: selecting, ordering, painting, and what check reports."""

import copy

import pytest

from custom_components.lightstage import compiler as comp
from custom_components.lightstage.example import (
    EXAMPLE_LAYOUT,
    EXAMPLE_LIGHTS,
    EXAMPLE_SCENES,
)
from custom_components.lightstage.layout import Layout
from custom_components.lightstage.palette import STARTER_PALETTE

LAYOUT = Layout(EXAMPLE_LAYOUT)


def caps():
    """What the simulated lights can do."""
    out = {}
    for entity, light in EXAMPLE_LIGHTS.items():
        kind = light.get("kind", "colour")
        out[entity] = comp.Caps(colour=kind == "colour", white=kind != "dim")
    return out


def run(scene, **kwargs):
    scene = {"name": "Test", **scene}
    return comp.compile_scene(scene, EXAMPLE_LAYOUT, STARTER_PALETTE, **kwargs)


def picked(where):
    problems = []
    labels = [s.label for s in comp.select(where, LAYOUT, problems)]
    assert problems == []
    return labels


def frame(compiled, number=0):
    """A frame as label -> text."""
    return {compiled.labels[e]: p.text() for e, p in compiled.frames[number].items()}


# ---- Selecting ---------------------------------------------------------------


def test_select_by_name():
    assert picked({"fixture": "reading_lamp"}) == ["reading_lamp"]
    assert picked({"room": "hall"}) == ["hall_light"]
    assert len(picked({"floor": "upper"})) == 3
    assert len(picked("all")) == len(picked({"all": True})) == 23
    assert picked({"room": ["hall", "bedroom"], "mount": "table"}) == [
        "bedside_left",
        "bedside_right",
    ]


def test_select_by_character():
    assert picked({"role": "task"}) == [
        "reading_lamp",
        "island_pendants/1",
        "island_pendants/2",
        "island_pendants/3",
    ]
    assert picked({"role": ["ambient"], "floor": "ground"}) == ["tv_strip"]
    assert picked({"beam": "down", "room": "living"}) == [
        "living_cans/1",
        "living_cans/2",
        "living_cans/3",
        "living_cans/4",
        "reading_lamp",
    ]


def test_select_by_position():
    # Bounds in metres, or at an anchor.
    assert picked({"room": "kitchen", "x_min": 7.0, "role": "general"}) == [
        "kitchen_cans/3",
        "kitchen_cans/4",
    ]
    assert picked({"room": "living", "x_max": "sofa", "y_min": "sofa"}) == [
        "reading_lamp"
    ]
    assert picked({"room": "living", "y_max": 1.0}) == [
        "living_cans/1",
        "living_cans/2",
    ]
    # Heights: the pendants hang at 1.6 m, the cans are in the ceiling.
    assert picked({"room": "kitchen", "below": 2.0}) == [
        "island_pendants/1",
        "island_pendants/2",
        "island_pendants/3",
    ]
    assert picked({"room": "living", "above": 2.5}) == [
        "living_cans/1",
        "living_cans/2",
        "living_cans/3",
        "living_cans/4",
    ]


def test_select_by_nearness():
    assert picked({"nearest": {"to": "sofa", "count": 2}}) == [
        "living_cans/3",
        "reading_lamp",
    ]
    assert picked({"nearest": {"to": "sofa"}}) == ["living_cans/3"]
    # Nearest among what the rest of the `where` leaves.
    assert picked({"role": "task", "nearest": {"to": "sofa"}}) == ["reading_lamp"]
    assert picked({"within": {"of": "island", "distance": 0.7}}) == [
        "island_pendants/1",
        "island_pendants/2",
        "island_pendants/3",
    ]
    # Anchors belong to a floor: the bed does not find lights downstairs.
    assert picked({"within": {"of": "bed", "distance": 50}}) == [
        "bedroom_ceiling",
        "bedside_left",
        "bedside_right",
    ]


def test_select_except():
    assert picked(
        {"room": "living", "except": {"role": ["general", "decorative"]}}
    ) == [
        "reading_lamp",
        "tv_strip",
    ]


@pytest.mark.parametrize(
    ("where", "expected"),
    [
        ({}, "must say which lights"),
        (None, "must say which lights"),
        ({"colour": "red"}, "`where` has no `colour`"),
        ({"room": "attic"}, "no room called `attic` in the layout"),
        ({"role": "mood"}, "no role called `mood` (one of task"),
        ({"x_min": "piano"}, "no anchor called `piano`"),
        ({"nearest": {"to": "sofa", "count": 0}}, "`count` is a whole number"),
        ({"within": {"of": "sofa"}}, "`within` needs"),
        ({"within": {"of": "sofa", "distance": 0.05}}, "finer than this floor"),
        ({"above": "high"}, "`above` is a height"),
    ],
)
def test_select_problems(where, expected):
    problems = []
    comp.select(where, LAYOUT, problems, "layer 1")
    assert any(expected in p for p in problems), problems


# ---- Ordering ----------------------------------------------------------------


def order(where, how):
    problems = []
    spots = comp.select(where, LAYOUT, problems)
    out = [s.label for s in comp.ordered(spots, how, LAYOUT, problems, "layer 1")]
    assert problems == []
    return out


def test_orders():
    cans = {"fixture": "kitchen_cans"}
    assert order(cans, None) == order(cans, "listed") == order(cans, "x")
    assert order(cans, "-x")[0] == "kitchen_cans/4"
    assert order({"fixture": "living_cans"}, "y")[-1] in (
        "living_cans/3",
        "living_cans/4",
    )
    assert order({"room": "kitchen"}, "height")[0].startswith("island_pendants")
    assert order({"room": "kitchen"}, "-z")[0].startswith("kitchen_cans")
    assert order({"room": "living", "role": "general"}, {"from": "sofa"}) == [
        "living_cans/3",
        "living_cans/1",
        "living_cans/4",
        "living_cans/2",
    ]
    assert order({"room": "living", "role": "general"}, "from: sofa")[0] == (
        "living_cans/3"
    )
    ring = order({"fixture": "chandelier"}, "ring")
    # Around the ring: each light's neighbour is next, wherever it starts.
    start = ring.index("chandelier/1")
    assert (ring[start:] + ring[:start]) == [f"chandelier/{n}" for n in range(1, 7)]


def test_order_problems():
    problems = []
    spots = comp.select({"room": "living"}, LAYOUT, problems)
    comp.ordered(spots, "spiral", LAYOUT, problems, "layer 1")
    comp.ordered(spots, {"from": "piano"}, LAYOUT, problems, "layer 1")
    assert "no order `spiral`" in problems[0]
    assert "no anchor called `piano`" in problems[1]


# ---- Painting ----------------------------------------------------------------


def test_levels():
    assert comp.parse_level(40) == 40
    assert comp.parse_level("40%") == 40
    assert comp.parse_level("2/255") == pytest.approx(0.784, abs=0.001)
    assert comp.parse_level("lowest") == "lowest"
    for bad in (0, -5, 101, "bright", "300/255", True, None, [40]):
        assert comp.parse_level(bad) is None


def test_one_colour_and_level_order():
    compiled = run(
        {
            "level": "20%",
            "levels": {"indigo": "30%"},
            "layers": [
                {"where": {"fixture": "bedside_left"}, "colour": "amber"},
                {"where": {"fixture": "bedside_right"}, "colour": "indigo"},
                {
                    "where": {"fixture": "bedroom_ceiling"},
                    "colour": "indigo",
                    "level": "2/255",
                },
            ],
        }
    )
    assert compiled.ok, compiled.problems
    assert frame(compiled) == {
        "bedroom_ceiling": "indigo@2",
        "bedside_left": "amber@51",
        "bedside_right": "indigo@76",
    }
    paint = compiled.frames[0]["light.example_bedside_left"]
    assert (paint.hs, paint.kelvin) == ((28.0, 100.0), None)


def test_default_level_and_inline_colours_and_off():
    compiled = run(
        {
            "layers": [
                {"where": {"fixture": "bedside_left"}, "colour": {"hs": [200, 80]}},
                {"where": {"fixture": "bedside_right"}, "colour": {"kelvin": 2400}},
                {"where": {"fixture": "bedroom_ceiling"}, "colour": "off"},
            ]
        }
    )
    assert frame(compiled) == {
        "bedroom_ceiling": "off",
        "bedside_left": "custom@128",
        "bedside_right": "custom@128",
    }
    assert compiled.frames[0]["light.example_bedside_right"].kelvin == 2400
    assert compiled.frames[0]["light.example_bedroom_ceiling"].as_dict() == {
        "brightness": 0,
        "name": "off",
    }


def test_later_layers_repaint_and_leave_removes():
    compiled = comp.compile_scene(
        EXAMPLE_SCENES["evening"], EXAMPLE_LAYOUT, STARTER_PALETTE, caps()
    )
    assert compiled.ok, compiled.problems
    now = frame(compiled)
    # Layer 1 painted this can; layer 4 (nearest the sofa) repainted it.
    assert now["living_cans/3"] == "warm_white@153"
    # The reading lamp was painted by layer 4 and then left alone by layer 5.
    assert "reading_lamp" not in now
    assert compiled.left_alone == [
        "reading_lamp",
        "island_pendants/1",
        "island_pendants/2",
    ]
    # Lights no layer mentions are not in the frame at all.
    assert "hall_light" not in now and "bedside_left" not in now
    assert now["chandelier/1"] == "amber@102" and now["chandelier/2"] == "rose@102"
    assert compiled.waiting == []
    assert not compiled.moves and len(compiled.frames) == 1


def test_gradient_runs_along_the_order():
    compiled = run(
        {
            "layers": [
                {
                    "where": {"fixture": "kitchen_cans"},
                    "order": "x",
                    "gradient": ["red", "blue"],
                    "level": 100,
                }
            ]
        }
    )
    hues = [p.hs[0] for p in compiled.frames[0].values()]
    # Red (0) to blue (230) the short way round the wheel, through magenta.
    assert hues[0] == 0 and hues[-1] == 230
    assert hues[1] == pytest.approx(316.7, abs=0.1)
    assert hues[2] == pytest.approx(273.3, abs=0.1)


def test_gradient_of_whites_stays_white():
    compiled = run(
        {
            "layers": [
                {
                    "where": {"fixture": "kitchen_cans"},
                    "gradient": ["daylight", "candle"],
                }
            ]
        }
    )
    kelvins = [p.kelvin for p in compiled.frames[0].values()]
    assert kelvins[0] == 6500 and kelvins[-1] == 2200
    assert kelvins == sorted(kelvins, reverse=True)
    assert all(p.hs is None for p in compiled.frames[0].values())


def test_gradient_with_three_stops_and_levels():
    compiled = run(
        {
            "layers": [
                {
                    "where": {"fixture": "chandelier"},
                    "gradient": ["red", "warm_white", "off"],
                    "level": 80,
                }
            ]
        }
    )
    paints = list(compiled.frames[0].values())
    assert paints[0].name == "red" and paints[-1].brightness == 0
    assert all(p.hs is not None for p in paints[:3])


def test_pattern_moves():
    compiled = comp.compile_scene(
        EXAMPLE_SCENES["carousel"], EXAMPLE_LAYOUT, STARTER_PALETTE, caps()
    )
    assert compiled.ok, compiled.problems
    assert compiled.moves and compiled.step == 8
    # Pattern of three shifting one place: three steps. Sequence of two held
    # three steps each: six. Together they come round after six.
    assert len(compiled.frames) == 6
    first = [compiled.frames[0][f"light.example_chandelier_{n}"].name for n in (1, 2)]
    second = [compiled.frames[1][f"light.example_chandelier_{n}"].name for n in (1, 2)]
    assert first[0] == second[1]  # the colour moved on one place
    strip = [f["light.example_tv_strip"].name for f in compiled.frames]
    assert strip == ["indigo"] * 3 + ["magenta"] * 3
    assert compiled.frames[0]["light.example_tv_strip"].brightness == 115  # 45%


def test_moving_gradient_goes_round():
    compiled = run(
        {
            "step": 5,
            "layers": [
                {
                    "where": {"fixture": "chandelier"},
                    "order": "ring",
                    "gradient": ["red", "blue"],
                    "shift": 2,
                }
            ],
        }
    )
    assert compiled.ok and len(compiled.frames) == 3
    assert compiled.frames[0] != compiled.frames[1]


def test_moving_needs_a_step():
    compiled = run(
        {"layers": [{"where": {"room": "hall"}, "sequence": ["amber", "red"]}]}
    )
    assert "layer 1: moves, but the scene has no `step`" in compiled.problems


@pytest.mark.parametrize(
    ("scene", "expected"),
    [
        ({"layers": []}, "the scene has no `layers`"),
        ({"name": "", "layers": [{"where": "all", "colour": "red"}]}, "needs a `name`"),
        ({"speed": 3, "layers": [{"where": "all", "colour": "red"}]}, "no `speed`"),
        ({"version": 2, "layers": [{"where": "all", "colour": "red"}]}, "`version`"),
        ({"step": 0.1, "layers": [{"where": "all", "colour": "red"}]}, "`step` is"),
        ({"level": "bright", "layers": [{"where": "all", "colour": "red"}]}, "`level`"),
        (
            {"levels": {"mauve": 4}, "layers": [{"where": "all", "colour": "red"}]},
            "no colour called `mauve`",
        ),
        ({"layers": [{"where": "all", "colour": "mauve"}]}, "no colour called `mauve`"),
        ({"layers": [{"where": "all", "colour": {"hs": [1]}}]}, "a colour `hs` is"),
        ({"layers": [{"where": "all"}]}, "needs one of colour"),
        ({"layers": [{"where": "all", "leave": False}]}, "needs one of colour"),
        (
            {"layers": [{"where": "all", "colour": "red", "pattern": ["red"]}]},
            "needs one of colour",
        ),
        ({"layers": [{"where": "all", "colour": ["red", "blue"]}]}, "is one colour"),
        ({"layers": [{"where": "all", "colour": "red", "hold": 0}]}, "`hold` and"),
        (
            {"step": 5, "layers": [{"where": "all", "colour": "red", "shift": 1}]},
            "`shift` moves a pattern",
        ),
        (
            {"layers": [{"where": "all", "colour": "red", "level": "x"}]},
            "the level `x`",
        ),
        ({"layers": [{"where": "all", "colour": "red", "speed": 1}]}, "has no `speed`"),
        ({"layers": ["red"]}, "layer 1: must be a mapping"),
        (
            {"layers": [{"where": {"room": "hall", "role": "task"}, "colour": "red"}]},
            "layer 1: selects no lights",
        ),
        ({"layers": [{"where": {"room": "hall"}, "leave": True}]}, "sets no lights"),
    ],
)
def test_scene_problems(scene, expected):
    compiled = run(scene)
    assert not compiled.ok
    assert compiled.frames == []
    assert any(expected in p for p in compiled.problems), compiled.problems


def test_not_a_scene_and_a_bad_layout():
    assert comp.compile_scene([], EXAMPLE_LAYOUT, STARTER_PALETTE).problems == [
        "the scene must be a mapping"
    ]
    compiled = comp.compile_scene({"name": "x"}, {"version": 3}, STARTER_PALETTE)
    assert compiled.problems[0].startswith("the layout: ")


def test_too_many_frames():
    compiled = run(
        {
            "step": 5,
            "layers": [
                {"where": {"room": "hall"}, "sequence": ["red", "blue"], "hold": 7},
                {"where": {"room": "bedroom"}, "sequence": ["red"] * 11},
            ],
        },
        options=comp.Options(max_frames=100),
    )
    assert "takes 154 steps to come round; the most is 100" in compiled.problems[0]


# ---- What check reports ------------------------------------------------------


def test_waiting_spots_are_reported_and_skipped():
    compiled = run(
        {"layers": [{"where": {"fixture": "island_pendants"}, "colour": "candle"}]}
    )
    assert compiled.ok
    assert compiled.waiting == ["island_pendants/3: no bulb matched to this spot yet"]
    assert compiled.layers[0]["selects"] == ["island_pendants/1", "island_pendants/2"]


def test_what_the_lights_cannot_do():
    compiled = run(
        {
            "layers": [
                {"where": {"fixture": "living_cans"}, "colour": "red"},
                {"where": {"fixture": "hall_light"}, "colour": "candle"},
                {"where": {"fixture": "bedside_left"}, "colour": "candle"},
                {
                    "where": {"fixture": "bedside_right"},
                    "colour": "red",
                    "level": "1/255",
                },
            ]
        },
        caps={
            **caps(),
            "light.example_bedside_left": comp.Caps(min_kelvin=2700),
            "light.example_bedside_right": comp.Caps(dim=False),
        },
    )
    assert compiled.ok
    text = "\n".join(compiled.cannot)
    assert "living_cans/1: cannot show colour (red); it gets the level only" in text
    assert "bedside_left: cannot show 2200 K (candle); it gets 2700 K" in text
    assert "bedside_right: level 1 of 255 is below what holds (2); it gets 2" in text
    assert "bedside_right: cannot dim; it is fully on" in text
    paints = compiled.frames[0]
    assert paints["light.example_living_can_1"].hs is None
    assert paints["light.example_hall_light"].kelvin is None  # dims only
    assert paints["light.example_bedside_left"].kelvin == 2700
    assert paints["light.example_bedside_right"].brightness == 255


def test_lowest_level_follows_each_light():
    layout = copy.deepcopy(EXAMPLE_LAYOUT)
    layout["floors"][1]["fixtures"][1]["quirks"] = {"min_brightness": 8}
    compiled = comp.compile_scene(
        EXAMPLE_SCENES["night"], layout, STARTER_PALETTE, caps()
    )
    assert frame(compiled) == {
        "hall_light": "amber@2",
        "bedside_left": "amber@8",
        "bedside_right": "amber@2",
    }
    assert compiled.cannot == [
        "hall_light: cannot show colour (amber); it gets the level only"
    ]


def test_a_white_on_a_colour_only_light_becomes_a_colour():
    compiled = run(
        {"layers": [{"where": {"fixture": "bedside_left"}, "colour": "candle"}]},
        caps={"light.example_bedside_left": comp.Caps(white=False)},
    )
    paint = compiled.frames[0]["light.example_bedside_left"]
    assert paint.kelvin is None and paint.hs is not None
    assert compiled.cannot == []


def test_wall_switch_note():
    compiled = run(
        {"layers": [{"where": {"fixture": "kitchen_cans"}, "colour": "red"}]}
    )
    assert compiled.notes[0].startswith("wall switch kitchen_wall:")
    whole = run({"layers": [{"where": {"room": "kitchen"}, "colour": "candle"}]})
    assert whole.notes == []


def test_commands_merge_into_groups_and_like_paints():
    compiled = run(
        {
            "layers": [
                {"where": {"fixture": ["chandelier", "tv_strip"]}, "colour": "amber"},
                {"where": {"fixture": "kitchen_cans"}, "colour": "amber"},
                {"where": {"fixture": "hall_light"}, "colour": "off"},
            ]
        }
    )
    calls = compiled.calls[0]
    # Everything amber goes in one command, the chandelier through its group.
    assert calls[0].entities == (
        "light.example_chandelier",
        "light.example_tv_strip",
        "light.example_kitchen_can_1",
        "light.example_kitchen_can_2",
        "light.example_kitchen_can_3",
        "light.example_kitchen_can_4",
    )
    # Off goes last.
    assert calls[-1].paint.brightness == 0 and len(calls) == 2
    assert compiled.cost["lights"] == {
        "commands": 2,
        "seconds": 0.5,
        "commands_per_second": 4.0,
        "fits": True,
    }


def test_networks_are_counted_apart():
    by_net = {
        "light.example_kitchen_can_1": comp.Caps(network="zha"),
        "light.example_kitchen_can_2": comp.Caps(network="zha"),
        "light.example_kitchen_can_3": comp.Caps(network="hue"),
        "light.example_kitchen_can_4": comp.Caps(network="hue"),
    }
    compiled = run(
        {"layers": [{"where": {"fixture": "kitchen_cans"}, "colour": "red"}]},
        caps=by_net,
    )
    assert {c.network: c.entities for c in compiled.calls[0]} == {
        "zha": ("light.example_kitchen_can_1", "light.example_kitchen_can_2"),
        "hue": ("light.example_kitchen_can_3", "light.example_kitchen_can_4"),
    }
    assert set(compiled.cost) == {"hue", "zha"}


def test_a_scene_the_network_cannot_carry_is_refused():
    scene = {
        "step": 1,
        "layers": [
            {
                "where": {"fixture": "chandelier"},
                "pattern": ["red", "gold", "green", "cyan", "blue", "violet"],
                "shift": 1,
            }
        ],
    }
    compiled = run(scene)
    assert not compiled.ok
    assert compiled.problems == [
        "step 0 needs 6 commands on lights: that takes 1.5 s at 4 a second, but "
        "the step is 1 s. Lengthen `step`, or paint fewer lights differently"
    ]
    assert compiled.cost["lights"]["fits"] is False
    # A faster network, or a slower scene, carries it.
    assert run(scene, options=comp.Options(commands_per_second=10)).ok
    assert run({**scene, "step": 2}).ok
    # A still scene is never refused for size: it only takes a while.
    still = run({"layers": [{**scene["layers"][0], "shift": 0}]})
    assert still.ok and still.cost["lights"]["seconds"] == 1.5


def test_report_and_table():
    compiled = comp.compile_scene(
        EXAMPLE_SCENES["evening"], EXAMPLE_LAYOUT, STARTER_PALETTE, caps()
    )
    report = compiled.report()
    assert report["ok"] and report["steps"] == 1 and report["lights"] == 15
    assert report["layers"][3] == {
        "layer": 4,
        "selects": ["living_cans/3", "reading_lamp"],
        "paint": "colour warm_white",
    }
    assert report["layers"][1]["paint"] == "pattern amber, rose"
    table = compiled.table()
    assert table.splitlines()[0] == "step 0"
    assert "  tv_strip         dusk_blue@64" in table
    assert "chandelier       amber@102  rose@102" in table
    steps = compiled.steps()
    assert steps[0]["lights"]["tv_strip"] == {
        "brightness": 64,
        "hs": [225.0, 60.0],
        "name": "dusk_blue",
    }
    same = run({"layers": [{"where": {"fixture": "chandelier"}, "colour": "red"}]})
    assert "chandelier       all red@128" in same.table()
    assert run({"layers": []}).table().startswith("No frames: ")


def test_frames_are_in_layout_order():
    compiled = run(
        {
            "layers": [
                {"where": {"room": "bedroom"}, "colour": "red"},
                {"where": {"fixture": "kitchen_cans"}, "order": "-x", "colour": "red"},
            ]
        }
    )
    assert list(frame(compiled)) == [
        "kitchen_cans/1",
        "kitchen_cans/2",
        "kitchen_cans/3",
        "kitchen_cans/4",
        "bedroom_ceiling",
        "bedside_left",
        "bedside_right",
    ]


def test_every_example_scene_compiles():
    for name, scene in EXAMPLE_SCENES.items():
        compiled = comp.compile_scene(scene, EXAMPLE_LAYOUT, STARTER_PALETTE, caps())
        assert compiled.ok, (name, compiled.problems)
