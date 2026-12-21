"""The layout format: what is sound, what is not, and how it is changed."""

import copy

import pytest

from custom_components.lightstage import layout as lay
from custom_components.lightstage.example import EXAMPLE_LAYOUT


def example():
    return copy.deepcopy(EXAMPLE_LAYOUT)


def test_example_house_is_sound():
    assert lay.validate_layout(EXAMPLE_LAYOUT) == []
    layout = lay.Layout(EXAMPLE_LAYOUT)
    assert len(layout.spots) == 23
    assert [s.label for s in layout.waiting()] == ["island_pendants/3"]


def test_labels_heights_and_inherited_character():
    layout = lay.Layout(EXAMPLE_LAYOUT)
    spot = layout.by_label["chandelier/3"]
    assert (spot.entity, spot.role, spot.index) == (
        "light.example_chandelier_3",
        "decorative",
        2,
    )
    assert (spot.switch, spot.group) == ("living_wall", "light.example_chandelier")
    # A single-light fixture's spot is called after the fixture.
    lamp = layout.by_label["reading_lamp"]
    assert (lamp.role, lamp.mount, lamp.beam, lamp.z) == ("task", "floor", "down", 1.4)
    # No z: the ceiling of the room, or the height that goes with the mount.
    assert layout.by_label["living_cans/1"].z == 2.6
    assert layout.by_label["bedside_left"].z == lay.MOUNT_HEIGHT["table"]
    # A strip is one spot, at the middle of its path.
    strip = layout.by_label["tv_strip"]
    assert (strip.x, strip.y, strip.z, strip.mount) == (5.1, 2.0, 0.9, "strip")
    assert layout.by_label["island_pendants/3"].estimated


def test_groups_only_when_every_spot_is_matched():
    layout = lay.Layout(EXAMPLE_LAYOUT)
    assert list(layout.groups()) == ["light.example_chandelier"]
    doc = lay.set_light(example(), "chandelier/2", entity=None)
    assert lay.Layout(doc).groups() == {}


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda d: d.update(version=2), "`version` must be 1"),
        (lambda d: d.update(home="x"), "the layout: has no `home`"),
        (lambda d: d["floors"][0]["rooms"].append({"id": "living"}), "already a room"),
        (lambda d: d["floors"][0]["rooms"].append({"id": "Big Room"}), "needs an `id`"),
        (
            lambda d: d["floors"][0]["rooms"][0].update(outline=[[0, 0], [1, 1]]),
            "three or more",
        ),
        (lambda d: d["floors"][0]["anchors"][0].update(at=[1]), "`at` is [x, y]"),
        (
            lambda d: d["floors"][0]["anchors"][0].update(room="attic"),
            "no room `attic`",
        ),
        (lambda d: d["floors"][0]["fixtures"][0].update(room="bedroom"), "no room"),
        (lambda d: d["floors"][0]["fixtures"][0].update(shape="blob"), "`shape`"),
        (lambda d: d["floors"][0]["fixtures"][0].update(role="mood"), "`role`"),
        (lambda d: d["floors"][0]["fixtures"][0].update(lights=[]), "at least one"),
        (
            lambda d: d["floors"][0]["fixtures"][0]["lights"][0].update(
                entity="switch.kettle"
            ),
            "light entity ID or null",
        ),
        (
            lambda d: d["floors"][0]["fixtures"][0]["lights"][0].update(
                entity="light.example_hall_light"
            ),
            "already at another spot",
        ),
        (
            lambda d: d["floors"][0]["fixtures"][0]["lights"][0].pop("entity"),
            "null while no bulb",
        ),
        (
            lambda d: d["floors"][0]["fixtures"][0]["lights"][0].update(
                label="chandelier/2"
            ),
            "already a label",
        ),
        (
            lambda d: d["floors"][0]["fixtures"][0]["lights"][0].update(colour="red"),
            "has no `colour`",
        ),
        (
            lambda d: d["floors"][0]["fixtures"][0].update(
                quirks={"min_brightness": 0}
            ),
            "`min_brightness`",
        ),
        (lambda d: d["floors"][0]["fixtures"][3].update(path=[[1, 1]]), "two or more"),
        (lambda d: d["floors"][0].update(accuracy=-1), "`accuracy`"),
    ],
)
def test_problems_are_named(change, expected):
    doc = example()
    change(doc)
    problems = lay.validate_layout(doc)
    assert any(expected in p for p in problems), problems
    with pytest.raises(lay.LayoutError):
        lay.Layout(doc)


def test_not_a_mapping():
    assert lay.validate_layout([]) == ["the layout must be a mapping"]
    assert lay.validate_layout({"version": 1, "floors": {}})[-1].startswith("`floors`")


def test_migration_hook():
    assert lay.migrate_layout(example()) == EXAMPLE_LAYOUT
    with pytest.raises(lay.LayoutError, match="newer than this Lightstage"):
        lay.migrate_layout({"version": 99, "floors": []})
    with pytest.raises(lay.LayoutError, match="version"):
        lay.migrate_layout({"floors": []})


def test_build_a_home_from_nothing():
    doc = lay.empty_layout()
    doc = lay.set_room(doc, "study", outline=[[0, 0], [3, 0], [3, 3], [0, 3]])
    assert doc["floors"][0]["id"] == "ground"
    doc = lay.set_anchor(doc, "desk", at=[1.5, 0.4], room="study")
    doc = lay.set_fixture(
        doc,
        "desk_lamps",
        room="study",
        shape="row",
        lights=[{"entity": None, "at": [1.0, 0.4]}, {"entity": None, "at": [2.0, 0.4]}],
    )
    doc = lay.set_light(doc, fixture="desk_lamps", at=[2.5, 0.4], estimated=True)
    layout = lay.Layout(doc)
    assert [s.label for s in layout.waiting()] == [
        "desk_lamps/1",
        "desk_lamps/2",
        "desk_lamps/3",
    ]
    doc = lay.match_bulbs(doc, "desk_lamps", ["light.a", "light.b", None])
    assert [s.entity for s in lay.Layout(doc).spots] == ["light.a", "light.b", None]
    # Read off in the other order: the bulbs swap spots.
    doc = lay.match_bulbs(doc, "desk_lamps", ["light.b", "light.a", None])
    assert [s.entity for s in lay.Layout(doc).spots] == ["light.b", "light.a", None]


def test_move_and_describe_a_light():
    doc = lay.set_light(example(), "reading_lamp", at=[0.8, 3.6, 1.3], role="ambient")
    lamp = lay.Layout(doc).by_label["reading_lamp"]
    assert (lamp.x, lamp.y, lamp.z, lamp.role) == (0.8, 3.6, 1.3, "ambient")
    # A spot can be named by the bulb that is at it, and a field removed.
    doc = lay.set_light(doc, "light.example_reading_lamp", role=None)
    assert lay.Layout(doc).by_label["reading_lamp"].role == "general"
    # The original is never changed.
    assert lay.Layout(EXAMPLE_LAYOUT).by_label["reading_lamp"].x == 0.6


def test_changes_that_do_not_hold_are_refused():
    with pytest.raises(lay.LayoutError, match="no spot called"):
        lay.set_light(example(), "nowhere", at=[0, 0])
    with pytest.raises(lay.LayoutError, match="`role`"):
        lay.set_light(example(), "reading_lamp", role="mood")
    with pytest.raises(lay.LayoutError, match="needs at least one light"):
        lay.set_fixture(example(), "new_one", room="hall")
    with pytest.raises(lay.LayoutError, match="say which `floor`"):
        lay.set_room(example(), "garage")
    with pytest.raises(lay.LayoutError, match="has 6 spots"):
        lay.match_bulbs(example(), "chandelier", ["light.a"])
    with pytest.raises(lay.LayoutError, match="say which spot"):
        lay.set_light(example(), at=[0, 0])


def test_rooms_on_a_named_floor_and_removal():
    doc = lay.set_room(example(), "garage", floor="ground")
    assert "garage" in lay.Layout(doc).rooms
    doc = lay.set_room(doc, "loft", floor="attic")
    assert lay.Layout(doc).room_floor["loft"] == "attic"
    doc = lay.remove(doc, "room", "garage")
    doc = lay.remove(doc, "anchor", "tv")
    doc = lay.remove(doc, "light", "chandelier/6")
    doc = lay.remove(doc, "fixture", "hall_light")
    layout = lay.Layout(doc)
    assert "garage" not in layout.rooms and "tv" not in layout.anchors
    assert "hall_light" not in layout.fixtures
    assert len([s for s in layout.spots if s.fixture == "chandelier"]) == 5
    with pytest.raises(lay.LayoutError, match="no anchor called"):
        lay.remove(doc, "anchor", "tv")
    with pytest.raises(lay.LayoutError, match="can remove"):
        lay.remove(doc, "floor", "upper")
    # A room that fixtures are still in cannot go.
    with pytest.raises(lay.LayoutError, match="no room `kitchen`"):
        lay.remove(example(), "room", "kitchen")


def test_describe_room():
    text = lay.Layout(EXAMPLE_LAYOUT).describe_room("kitchen")
    assert "Anchors: island at (6.9, 2.2)." in text
    assert "wall switch kitchen_wall" in text
    assert "island_pendants/3: (7.5, 2.2, 1.6) - [no bulb matched yet; position" in text
    with pytest.raises(lay.LayoutError):
        lay.Layout(EXAMPLE_LAYOUT).describe_room("attic")


def test_guess_role():
    assert lay.guess_role("reading_lamp") == "task"
    assert lay.guess_role("tv_strip") == "ambient"
    assert lay.guess_role("chandelier") == "decorative"
    assert lay.guess_role("corner", mount="table") == "ambient"
    assert lay.guess_role("ceiling") == "general"


# ---- Rooms that are not rectangles -------------------------------------------

# A U, open at the top: two arms with nothing between them.
_U = [[0, 0], [2, 0], [2, 3], [6, 3], [6, 0], [8, 0], [8, 5], [0, 5]]


def test_the_example_hall_is_not_a_rectangle():
    """The example house keeps a room that is not a rectangle in every test."""
    hall = lay.Layout(EXAMPLE_LAYOUT).rooms["hall"]["outline"]
    assert len(hall) == 6 and not lay.is_rectangle(hall)
    assert lay.floor_area(hall) == pytest.approx(8.6 * 1.4 + 1.4 * 1.5)
    assert lay.is_rectangle(lay.Layout(EXAMPLE_LAYOUT).rooms["kitchen"]["outline"])
    # Four corners are not always a rectangle.
    assert not lay.is_rectangle([[0, 0], [4, 0], [5, 3], [0, 3]])


def test_inside_follows_the_real_outline():
    hall = lay.Layout(EXAMPLE_LAYOUT).rooms["hall"]["outline"]
    assert lay._inside([0.3, 4.8], hall)  # by the front door
    assert lay._inside([8.0, 6.5], hall)  # down the leg of the L
    # Inside the rectangle around the hall, but not in the hall.
    assert not lay._inside([3.0, 6.5], hall)


def test_a_rooms_name_is_written_inside_it():
    x, y = lay.name_point(_U)
    # The middle of the corners, x = 4, is in the gap of the U.
    assert not lay._inside([4, 0.3], _U)
    assert lay._inside([x, y], _U) and y == pytest.approx(0.3)
    # A plain room: the middle of its top wall, a little down.
    assert lay.name_point([[0, 0], [4, 0], [4, 3], [0, 3]]) == pytest.approx((2, 0.3))
    # A triangle with a slanted wall, and a room shorter than the drop.
    x, y = lay.name_point([[0, 0], [4, 0], [2, 4]], 1.0)
    assert lay._inside([x, y], [[0, 0], [4, 0], [2, 4]])
    assert lay.name_point([[0, 0], [4, 0], [4, 0.2], [0, 0.2]])[1] == pytest.approx(0.1)


def test_describe_room_says_when_a_room_is_not_a_rectangle():
    layout = lay.Layout(EXAMPLE_LAYOUT)
    hall = layout.describe_room("hall")
    assert "Spans x 0 to 8.6 m, y 4.1 to 7 m." in hall
    assert "Not a rectangle: 14.1 m² inside corners (0, 4.1), (8.6, 4.1)" in hall
    assert "Not a rectangle" not in layout.describe_room("kitchen")


def test_a_room_can_become_any_shape():
    doc = lay.set_room(example(), "kitchen", outline=_U)
    assert lay.Layout(doc).rooms["kitchen"]["outline"] == _U
    with pytest.raises(lay.LayoutError, match="three or more"):
        lay.set_room(example(), "kitchen", outline=[[0, 0], [1, 1]])


# ---- Bringing in another document's floors -----------------------------------


def _one_floor(floor_id="cellar", room="store", fixture="store_light"):
    return {
        "version": 1,
        "floors": [
            {
                "id": floor_id,
                "rooms": [{"id": room, "outline": [[0, 0], [3, 0], [3, 2], [0, 2]]}],
                "fixtures": [
                    {
                        "id": fixture,
                        "room": room,
                        "lights": [{"entity": None, "at": [1, 1, 2]}],
                    }
                ],
            }
        ],
    }


def test_a_new_floor_joins_the_others():
    doc = lay.merge_floors(example(), _one_floor())
    assert [f["id"] for f in doc["floors"]] == ["ground", "upper", "cellar"]
    layout = lay.Layout(doc)
    assert "store_light" in layout.by_label and "chandelier/1" in layout.by_label
    # Nothing given was changed.
    assert [f["id"] for f in EXAMPLE_LAYOUT["floors"]] == ["ground", "upper"]


def test_a_floor_with_the_same_id_is_replaced_and_the_rest_kept():
    doc = lay.merge_floors(example(), _one_floor("upper", "loft", "loft_light"))
    assert [f["id"] for f in doc["floors"]] == ["ground", "upper"]
    layout = lay.Layout(doc)
    assert set(layout.rooms) == {"living", "kitchen", "hall", "loft"}
    assert "chandelier/1" in layout.by_label


def test_an_empty_layout_takes_a_floor():
    doc = lay.merge_floors({"version": 1, "floors": []}, _one_floor())
    assert [f["id"] for f in doc["floors"]] == ["cellar"]


def test_what_does_not_fit_is_refused():
    # The incoming document is not sound.
    with pytest.raises(lay.LayoutError):
        lay.merge_floors(example(), {"version": 1, "floors": "none"})
    # A room with the name of a room on another floor.
    with pytest.raises(lay.LayoutError, match="kitchen"):
        lay.merge_floors(example(), _one_floor(room="kitchen"))
