"""Light positions from Spatial Context and Device Floorplan.

The documents here are made up, in the shapes those projects' own code and
documents give. Neither project is installed: Spatial Context's action and
Device Floorplan's sensor are stood in for.
"""

from __future__ import annotations

import pytest
from homeassistant.core import SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.lightstage import importers
from custom_components.lightstage.const import DOMAIN
from custom_components.lightstage.layout import Layout, LayoutError


def _device(entity, x, y, height=None, device_id=None):
    return {
        "device_id": device_id,
        "entity_id": entity,
        "name": entity.split(".")[1].replace("_", " ").title(),
        "domain": entity.split(".")[0],
        "x": x * 50,
        "y": y * 50,
        "x_m": x,
        "y_m": y,
        "height_m": height,
    }


def spatial_map():
    """Two floors: a measured cellar and an attic nobody measured."""
    return {
        "exported_at": "2026-12-20T10:00:00+00:00",
        "floors": [
            {
                "floor_id": "cellar",
                "name": "Cellar",
                "meters_per_unit": 0.02,
                "rooms": [
                    {
                        "id": "r1",
                        "name": "Wine Store",
                        "devices": [
                            _device("light.wine_rack", 1.2, 0.8, 2.1),
                            _device("light.store_door", 2.5, 0.4),
                            _device("sensor.cellar_damp", 0.3, 0.3, 1.0),
                        ],
                    },
                    {
                        "id": None,
                        "name": "Unassigned",
                        "devices": [_device("light.stair_foot", 4.0, 3.0, 1.8)],
                    },
                ],
                "walls": [],
            },
            {
                "floor_id": "attic",
                "name": "Attic",
                "meters_per_unit": None,
                "rooms": [
                    {
                        "id": "r9",
                        "name": "Loft",
                        "devices": [
                            {**_device("light.loft", 1, 1), "x_m": None, "y_m": None}
                        ],
                    }
                ],
                "walls": [],
            },
        ],
        "property_meters_per_unit": None,
        "outdoor_devices": [],
    }


def floorplan_sensor():
    """A measured plan, 1000 by 800 pixels at 1 cm a pixel."""
    return {
        "plan_id": "cellar",
        "plan_name": "Cellar",
        "kind": "floor",
        "floor_id": "cellar",
        "image_type": "top",
        "image_width": 1000,
        "image_height": 800,
        "metres_per_px_x": 0.01,
        "metres_per_px_y": 0.01,
        "devices": {
            "abc123": {
                "name": "Wine rack",
                "area_id": "wine_store",
                "x": 12.0,
                "y": 10.0,
                "px": 120,
                "py": 80,
                "main_entity": "light.wine_rack",
                "entities": ["light.wine_rack", "sensor.wine_rack_power"],
            },
            "def456": {
                "name": "Damp sensor",
                "area_id": "wine_store",
                "x": 3.0,
                "y": 3.75,
                "px": 30,
                "py": 30,
                "main_entity": "sensor.cellar_damp",
                "entities": ["sensor.cellar_damp"],
            },
        },
        "entities": {
            "light.stair_foot": {
                "name": "Stair foot",
                "x": 40.0,
                "y": 37.5,
                "px": 400,
                "py": 300,
                "main_entity": "light.stair_foot",
                "entities": ["light.stair_foot"],
            }
        },
        "areas": {"wine_store": {"name": "Wine Store", "x": 20, "y": 20}},
    }


# ---- Reading the documents ---------------------------------------------------


def test_spatial_context_gives_places_in_metres():
    placed, notes = importers.read_spatial_context(spatial_map())
    assert [(p.entities, p.x, p.y, p.z, p.floor, p.room) for p in placed] == [
        (["light.wine_rack"], 1.2, 0.8, 2.1, "cellar", "Wine Store"),
        (["light.store_door"], 2.5, 0.4, None, "cellar", "Wine Store"),
        (["sensor.cellar_damp"], 0.3, 0.3, 1.0, "cellar", "Wine Store"),
        (["light.stair_foot"], 4.0, 3.0, 1.8, "cellar", None),
    ]
    (note,) = notes
    assert "`attic` has no scale" in note and "1 devices" in note


def test_device_floorplan_gives_places_in_metres():
    placed, notes = importers.read_device_floorplan(floorplan_sensor())
    assert notes == []
    rack, damp, stair = placed
    assert (rack.x, rack.y, rack.area, rack.room) == (
        pytest.approx(1.2),
        pytest.approx(0.8),
        "wine_store",
        "Wine Store",
    )
    assert rack.device == "abc123" and rack.entities[0] == "light.wine_rack"
    assert damp.entities == ["sensor.cellar_damp"]
    # Something placed on its own goes by its entity ID and has no device.
    assert stair.device is None and stair.entities == ["light.stair_foot"]
    assert (stair.x, stair.y) == (pytest.approx(4.0), pytest.approx(3.0))


def test_plans_that_cannot_give_metres_are_left_out_with_a_reason():
    plan = floorplan_sensor()
    del plan["metres_per_px_x"]
    placed, notes = importers.read_device_floorplan([plan])
    assert placed == [] and "is not measured" in notes[0] and "3 devices" in notes[0]
    view = {**floorplan_sensor(), "kind": "view"}
    placed, notes = importers.read_device_floorplan(view)
    assert placed == [] and "is a view" in notes[0]


def test_other_documents_are_refused():
    with pytest.raises(LayoutError, match="not a Spatial Context map"):
        importers.read_spatial_context({"hello": 1})
    with pytest.raises(LayoutError, match="not a Device Floorplan plan"):
        importers.read_device_floorplan({"hello": 1})
    with pytest.raises(LayoutError, match="not a Device Floorplan plan"):
        importers.read_device_floorplan("text")


# ---- Adding to a layout ------------------------------------------------------


def test_lights_join_a_layout_in_rooms_of_the_same_name():
    placed, _ = importers.read_spatial_context(spatial_map())
    lights = [(p.entities[0], p) for p in placed if p.entities[0].startswith("light.")]
    doc, added, notes = importers.add_lights({"version": 1, "floors": []}, lights)
    assert added == ["light.wine_rack", "light.store_door", "light.stair_foot"]
    layout = Layout(doc)
    assert set(layout.rooms) == {"wine_store"}
    assert doc["floors"][0]["rooms"][0]["name"] == "Wine Store"
    rack, door, stair = doc["floors"][0]["fixtures"]
    assert rack == {
        "id": "wine_rack",
        "name": "Wine Rack",
        "room": "wine_store",
        "lights": [{"entity": "light.wine_rack", "at": [1.2, 0.8, 2.1]}],
    }
    # No height given: one is assumed, and said to be.
    assert door["lights"][0]["at"] == [2.5, 0.4, 2.4]
    assert door["lights"][0]["estimated"] is True
    assert "room" not in stair
    assert any("1 lights came with no height" in note for note in notes)
    # Bringing the same in again adds nothing.
    again, added, notes = importers.add_lights(doc, lights)
    assert again == doc and added == []
    assert "3 lights were already in the layout" in notes[0]


def test_names_that_are_taken_get_another():
    here = {
        "version": 1,
        "floors": [
            {
                "id": "ground",
                "rooms": [
                    {"id": "wine_store", "outline": [[0, 0], [3, 0], [3, 2], [0, 2]]}
                ],
                "fixtures": [
                    {
                        "id": "wine_rack",
                        "room": "wine_store",
                        "lights": [{"entity": None, "at": [1, 1, 2]}],
                    }
                ],
            }
        ],
    }
    place = importers.Placed(x=1, y=1, floor="cellar", room="Wine Store")
    doc, _, _ = importers.add_lights(here, [("light.wine_rack", place)])
    cellar = doc["floors"][1]
    assert cellar["rooms"][0]["id"] == "wine_store_cellar"
    assert cellar["fixtures"][0]["id"] == "wine_rack_2"
    # On a floor that already has rooms drawn, the person is told to look.
    place = importers.Placed(x=1, y=1, floor="ground", area="wine_store")
    doc, _, notes = importers.add_lights(here, [("light.other", place)])
    assert doc["floors"][0]["fixtures"][1]["room"] == "wine_store"
    assert any("already has rooms drawn here" in note for note in notes)


# ---- The action --------------------------------------------------------------


@pytest.fixture
def act(hass, entry):
    async def call(action, /, **data):
        return await hass.services.async_call(
            DOMAIN, action, data, blocking=True, return_response=True
        )

    return call


async def test_the_action_shows_first_and_saves_when_told(hass, entry, act):
    home = entry.runtime_data.home
    before = home.layout_doc
    got = await act(
        "import_positions", source="spatial_context", document=spatial_map()
    )
    assert got["added"] == ["light.wine_rack", "light.store_door", "light.stair_foot"]
    assert got["saved"] is False and home.layout_doc == before
    assert [f["id"] for f in got["layout"]["floors"]] == ["ground", "upper", "cellar"]
    assert any("no scale" in note for note in got["notes"])

    got = await act(
        "import_positions", source="spatial_context", document=spatial_map(), apply=True
    )
    assert got["saved"] is True and got["layout"] is None
    assert home.layout.by_entity["light.wine_rack"].room == "wine_store"
    assert "chandelier/1" in home.layout.by_label  # the rest of the home is as it was


async def test_the_action_asks_spatial_context_itself(hass, entry, act):
    with pytest.raises(HomeAssistantError, match="Spatial Context is not set up"):
        await act("import_positions", source="spatial_context")

    hass.services.async_register(
        "spatial_context",
        "get_map",
        lambda call: spatial_map(),
        supports_response=SupportsResponse.ONLY,
    )
    got = await act("import_positions", source="spatial_context")
    assert len(got["added"]) == 3


async def test_the_action_reads_device_floorplan_sensors_and_devices(hass, entry, act):
    with pytest.raises(HomeAssistantError, match="Device Floorplan has no plan"):
        await act("import_positions", source="device_floorplan")

    # A device with two lights, of which the plan names neither.
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=entry.entry_id, identifiers={("made_up", "strip")}
    )
    registry = er.async_get(hass)
    for name in ("shelf_left", "shelf_right"):
        registry.async_get_or_create(
            "light", "made_up", name, device_id=device.id, suggested_object_id=name
        )
    plan = floorplan_sensor()
    plan["devices"][device.id] = {
        "name": "Shelf strip",
        "area_id": "wine_store",
        "px": 250,
        "py": 40,
        "main_entity": "sensor.shelf_power",
        "entities": ["sensor.shelf_power"],
    }
    hass.states.async_set("sensor.device_floorplan_cellar", "3", plan)
    got = await act("import_positions", source="device_floorplan")
    assert got["added"] == [
        "light.wine_rack",
        "light.shelf_left",
        "light.shelf_right",
        "light.stair_foot",
    ]
    fixtures = {f["id"]: f for f in got["layout"]["floors"][-1]["fixtures"]}
    assert fixtures["shelf_left"]["lights"][0]["at"] == [2.5, 0.4, 2.4]
    assert fixtures["shelf_left"]["room"] == "wine_store"


async def test_nothing_to_bring_in_is_said_plainly(hass, entry, act):
    only_sensor = spatial_map()
    only_sensor["floors"] = only_sensor["floors"][:1]
    only_sensor["floors"][0]["rooms"] = [
        {"id": "r1", "name": "Wine Store", "devices": [_device("sensor.x", 1, 1)]}
    ]
    got = await act(
        "import_positions", source="spatial_context", document=only_sensor, apply=True
    )
    assert got["added"] == [] and got["saved"] is False
    assert "Nothing placed there is a light, of 1 things." in got["notes"]
