"""The actions, the AI tool set and the scene entities."""

import asyncio
import importlib.util
from pathlib import Path

import probatio
import pytest
from homeassistant.core import Context
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import llm

from custom_components.lightstage.const import DOMAIN
from custom_components.lightstage.example import EXAMPLE_SCENES
from custom_components.lightstage.operations import OPERATIONS
from custom_components.lightstage.player import Timing

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = ROOT / "custom_components" / "lightstage"


@pytest.fixture
def rt(entry):
    runtime = entry.runtime_data
    runtime.player.timing = Timing(
        settle=0.01, retry_pause=0.01, off_grace=0.05, first_fade=0
    )
    runtime.player.commands_per_second = 1000
    return runtime


@pytest.fixture
def act(hass, rt):
    """Call a Lightstage action as an administrator and get its answer."""

    async def call(action, /, **data):
        return await hass.services.async_call(
            DOMAIN, action, data, blocking=True, return_response=True
        )

    return call


def quiet(sim):
    return all(light.commands == [] for light in sim.values())


# ---- Reading -------------------------------------------------------------------


async def test_read_the_home(act, sim):
    got = await act("get_layout")
    assert got["summary"]["spots"] == 23
    assert got["summary"]["waiting_for_a_bulb"] == ["island_pendants/3"]
    assert got["layout"]["floors"][0]["id"] == "ground"

    rooms = (await act("describe_room"))["description"]
    assert "living (floor ground): 12 lights in chandelier, living_cans" in rooms
    kitchen = (await act("describe_room", room="kitchen"))["description"]
    assert "island_pendants/3: (7.5, 2.2, 1.6) - [no bulb matched yet" in kitchen
    assert quiet(sim)


async def test_find_lights(act):
    near = (await act("find_lights", near="sofa", where={"room": "living"}))["lights"]
    assert [light["label"] for light in near[:2]] == ["living_cans/3", "reading_lamp"]
    assert near[0]["metres_from"] == 0.22
    assert near[0]["at"] == [1.2, 3.1, 2.6] and near[0]["role"] == "general"
    task = (await act("find_lights", where="role: task"))["lights"]
    assert len(task) == 4 and task[-1]["entity"] is None and task[-1]["estimated"]
    assert len((await act("find_lights"))["lights"]) == 23
    with pytest.raises(ServiceValidationError, match="no room called `attic`"):
        await act("find_lights", where={"room": "attic"})
    with pytest.raises(ServiceValidationError, match="no anchor called `piano`"):
        await act("find_lights", near="piano")


async def test_draw(act):
    svg = (await act("draw_layout"))["svg"]
    assert svg.startswith("<svg ") and "<title>chandelier/1</title>" in svg
    coloured = (await act("draw_layout", scene="carousel", step=7))["svg"]
    assert "<title>Carousel, step 1</title>" in coloured  # 7 of 6 steps: comes round
    assert coloured.count('fill="#e4e4e0"') == 15  # the 7 it sets are coloured


async def test_unplaced_lights(hass, act):
    hass.states.async_set(
        "light.new_bulb",
        "on",
        {"supported_color_modes": ["hs"], "friendly_name": "New"},
    )
    hass.states.async_set("light.old_bulb", "off", {"supported_color_modes": ["onoff"]})
    lights = (await act("unplaced_lights"))["lights"]
    assert lights == [
        # The pendant nobody has matched to its spot yet.
        {
            "entity": "light.example_island_pendant_3",
            "name": "Example island pendant 3",
            "area": None,
            "colour": False,
            "is_group": False,
        },
        {
            "entity": "light.new_bulb",
            "name": "New",
            "area": None,
            "colour": True,
            "is_group": False,
        },
        {
            "entity": "light.old_bulb",
            "name": "old bulb",
            "area": None,
            "colour": False,
            "is_group": False,
        },
    ]


# ---- Building a layout -----------------------------------------------------------


async def test_build_a_room_through_the_actions(act, rt, sim):
    await act(
        "set_room",
        room="study",
        floor="upper",
        outline=[[4, 0], [7, 0], [7, 3], [4, 3]],
        height=2.5,
    )
    await act("set_anchor", anchor="desk", at=[5.5, 0.4], room="study")
    made = await act(
        "set_fixture",
        fixture="desk_lamps",
        room="study",
        shape="row",
        mount="table",
        lights=[{"entity": None, "at": [5.0, 0.4]}, {"entity": None, "at": [6.0, 0.4]}],
    )
    # The role is a first guess from the name, to read back to the person.
    assert made["fixture"]["role"] == "task"
    assert [s["label"] for s in made["spots"]] == ["desk_lamps/1", "desk_lamps/2"]
    added = await act("set_light", fixture="desk_lamps", at=[6.5, 0.4], estimated=True)
    assert added["light"]["label"] == "desk_lamps/3" and added["light"]["estimated"]

    moved = await act(
        "set_light",
        label="desk_lamps/3",
        at=[6.6, 0.5, 0.9],
        new_label="D3",
        role="accent",
    )
    assert moved["light"] == {
        "label": "D3",
        "entity": None,
        "floor": "upper",
        "room": "study",
        "fixture": "desk_lamps",
        "at": [6.6, 0.5, 0.9],
        "role": "accent",
        "mount": "table",
        "beam": "omni",
        "estimated": True,
    }
    cleared = await act("set_light", label="D3", clear=["estimated", "role"])
    assert "estimated" not in cleared["light"] and cleared["light"]["role"] == "task"

    text = (await act("describe_room", room="study"))["description"]
    assert "Anchors: desk at (5.5, 0.4)." in text and "Ceiling at 2.5 m." in text

    gone = await act("remove", kind="light", id="D3")
    assert gone["summary"]["spots"] == 25
    with pytest.raises(ServiceValidationError, match="no room `study`"):
        await act("remove", kind="room", id="study")
    assert "study" in rt.home.layout.rooms
    assert quiet(sim)


async def test_changes_that_do_not_hold_change_nothing(act, rt):
    before = rt.home.layout_doc
    with pytest.raises(ServiceValidationError, match="no spot called `nowhere`"):
        await act("set_light", label="nowhere", at=[1, 1])
    with pytest.raises(ServiceValidationError, match="needs at least one light"):
        await act("set_fixture", fixture="empty", room="hall")
    with pytest.raises(ServiceValidationError, match="`floors` must be a list"):
        await act("set_layout", layout="version: 1\nfloors: none")
    with pytest.raises(ServiceValidationError, match="not readable YAML"):
        await act("set_layout", layout="version: [1")
    with pytest.raises(Exception, match="role"):
        await act("set_light", label="reading_lamp", role="mood")
    assert rt.home.layout_doc == before


async def test_set_layout_can_keep_the_other_floors(act, rt):
    cellar = {
        "version": 1,
        "floors": [{"id": "cellar", "rooms": [{"id": "store", "height": 2.1}]}],
    }
    summary = (await act("set_layout", layout=cellar, keep_other_floors=True))[
        "summary"
    ]
    assert set(rt.home.layout.floors) == {"ground", "upper", "cellar"}
    assert "store" in rt.home.layout.rooms and summary
    # Without it, the document is the whole layout.
    await act("set_layout", layout=cellar)
    assert set(rt.home.layout.floors) == {"cellar"}


async def test_set_layout_from_yaml(act, rt):
    text = (ROOT / "examples" / "house.layout.yaml").read_text()
    text = text.replace("id: sofa", "id: couch")
    summary = (await act("set_layout", layout=text))["summary"]
    assert "couch" in summary["anchors"] and "sofa" not in rt.home.layout.anchors


# ---- Identifying bulbs -----------------------------------------------------------


async def test_identify_by_colour_then_match(hass, act, rt, sim):
    await hass.services.async_call(
        "light",
        "turn_on",
        {"entity_id": "light.example_chandelier_2", "brightness": 33},
        blocking=True,
    )
    shown = await act("identify", fixture="chandelier")
    assert [c["colour"] for c in shown["colours"]] == [
        "red",
        "green",
        "blue",
        "yellow",
        "pink",
        "cyan",
    ]
    assert shown["colours"][2]["entity"] == "light.example_chandelier_3"
    # A colour to draw each one with, for the panel.
    assert shown["colours"][0]["fill"] == "#ff0000"
    assert shown["colours"][2]["fill"] == "#0000ff"
    assert shown["white_only"] == [] and shown["did_not_answer"] == []
    assert hass.states.get("light.example_chandelier_3").attributes["hs_color"] == (
        240.0,
        100.0,
    )
    assert "read the colours off" in shown["ask"]

    # The person reads them off: the first two were the other way round.
    order = [f"light.example_chandelier_{n}" for n in (2, 1, 3, 4, 5, 6)]
    matched = await act("match_bulbs", fixture="chandelier", entities=order)
    assert matched["spots"][0]["entity"] == "light.example_chandelier_2"
    assert len(matched["lights_put_back"]) == 6
    assert (
        rt.home.layout.by_label["chandelier/2"].entity == "light.example_chandelier_1"
    )
    # The lights are as they were.
    two = hass.states.get("light.example_chandelier_2")
    assert two.state == "on" and two.attributes["brightness"] == 33
    assert hass.states.get("light.example_chandelier_3").state == "off"


async def test_identify_finds_unplaced_bulbs_in_the_rooms_area(hass, act, entry):
    """A bulb nobody has placed is offered with the fixture's own bulbs."""
    from homeassistant.helpers import area_registry as ar

    area = ar.async_get(hass).async_get_or_create("kitchen")
    assert area.id == "kitchen"  # the example kitchen's `area`
    er.async_get(hass).async_update_entity(
        "light.example_kitchen_can_4", area_id=area.id
    )
    await act("set_light", label="kitchen_cans/4", entity=None)
    shown = await act("identify", fixture="kitchen_cans", seconds=5)
    assert [c["entity"] for c in shown["colours"]] == [
        "light.example_kitchen_can_1",
        "light.example_kitchen_can_2",
        "light.example_kitchen_can_3",
        "light.example_kitchen_can_4",
    ]
    await act("stop")


async def test_identify_white_only_says_to_blink(act):
    with pytest.raises(ServiceValidationError, match="one at a time with method"):
        await act("identify", fixture="living_cans")
    with pytest.raises(ServiceValidationError, match="say which .entities."):
        await act("identify")
    with pytest.raises(ServiceValidationError, match="no light `light.nope`"):
        await act("identify", entities=["light.nope"])
    with pytest.raises(ServiceValidationError, match="one light at a time"):
        await act("identify", fixture="living_cans", method="blink")


async def test_identify_by_blink(act, rt, sim, monkeypatch):
    blinks = []

    async def blink(entity, times, period):
        blinks.append((entity, times))

    monkeypatch.setattr(rt.player, "async_blink", blink)
    got = await act(
        "identify", entities=["light.example_living_can_2"], method="blink", times=2
    )
    assert got["blinked"] == "light.example_living_can_2"
    assert blinks == [("light.example_living_can_2", 2)]


# ---- Scenes ----------------------------------------------------------------------


async def test_check_and_frames_touch_nothing(act, sim):
    report = await act("check_scene", scene="evening")
    assert report["ok"] and report["lights"] == 15
    assert report["layers"][4]["paint"] == "left alone"
    frames = await act("scene_frames", scene=EXAMPLE_SCENES["carousel"])
    assert frames["table"].startswith("step 0\n  chandelier")
    assert len(frames["steps"]) == 6
    text = "name: Mine\nlayers:\n  - where: {room: hall}\n    colour: mauve\n"
    bad = await act("check_scene", scene=text)
    assert bad == {**bad, "ok": False}
    assert bad["problems"] == ["layer 1: no colour called `mauve` in the palette"]
    with pytest.raises(ServiceValidationError, match="no saved scene called `dawn`"):
        await act("check_scene", scene="dawn")
    assert quiet(sim)


async def test_play_stop_through_the_actions(hass, act, rt):
    played = await act("play_scene", scene="night")
    assert played["playing"] == "Night" and played["not_as_asked"] == []
    assert played["cannot"] == [
        "hall_light: cannot show colour (amber); it gets the level only"
    ]
    assert hass.states.get("light.example_bedside_left").attributes["brightness"] == 2
    assert (await act("status"))["playing"] == "Night"
    stopped = await act("stop")
    assert stopped["stopped"] == "Night" and len(stopped["restored"]) == 3
    assert hass.states.get("light.example_bedside_left").state == "off"
    assert (await act("status"))["last_stop"] == "it was stopped"


async def test_a_scene_with_problems_is_not_played_or_saved(act, sim, rt):
    too_fast = {
        "name": "Too fast",
        "step": 1,
        "layers": [
            {
                "where": {"fixture": "chandelier"},
                "pattern": ["red", "gold", "green", "cyan", "blue", "violet"],
                "shift": 1,
            }
        ],
    }
    rt.player.commands_per_second = 4
    with pytest.raises(ServiceValidationError, match="was not played: step 0 needs 6"):
        await act("play_scene", scene=too_fast)
    with pytest.raises(ServiceValidationError, match="was not saved: step 0 needs 6"):
        await act("save_scene", scene=too_fast)
    assert quiet(sim) and "too_fast" not in rt.home.scenes


async def test_saved_scenes_are_scene_entities(hass, act, rt, sim):
    assert hass.states.get("scene.evening").attributes["description"].startswith("Warm")
    assert hass.states.get("scene.carousel").attributes["moves"] is True
    assert hass.states.get("scene.night").attributes["icon"] == "mdi:weather-night"

    saved = await act(
        "save_scene",
        scene={
            "name": "Bed Time",
            "layers": [
                {"where": {"room": "bedroom", "mount": "table"}, "colour": "candle"}
            ],
        },
    )
    assert saved["scene_id"] == "bed_time"
    await hass.async_block_till_done()
    assert hass.states.get("scene.bed_time") is not None
    listed = (await act("list_scenes"))["scenes"]
    assert [s["scene_id"] for s in listed] == [
        "bed_time",
        "carousel",
        "evening",
        "night",
    ]
    assert (await act("get_scene", scene_id="bed_time"))["scene"]["name"] == "Bed Time"

    # Anyone can turn it on, like any scene.
    assert quiet(sim)
    await hass.services.async_call(
        "scene", "turn_on", {"entity_id": "scene.bed_time"}, blocking=True
    )
    assert (
        hass.states.get("light.example_bedside_left").attributes["color_temp_kelvin"]
        == 2200
    )
    assert rt.player.status()["playing"] == "Bed Time"

    await act("delete_scene", scene_id="bed_time")
    await hass.async_block_till_done()
    assert hass.states.get("scene.bed_time") is None
    assert er.async_get(hass).async_get("scene.bed_time") is None
    with pytest.raises(ServiceValidationError, match="no saved scene"):
        await act("get_scene", scene_id="bed_time")


async def test_a_saved_scene_that_no_longer_checks_is_refused(hass, act, sim):
    await act("remove", kind="fixture", id="hall_light")
    await act("remove", kind="fixture", id="bedside_left")
    await act("remove", kind="fixture", id="bedside_right")
    with pytest.raises(Exception, match="selects no lights"):
        await hass.services.async_call(
            "scene", "turn_on", {"entity_id": "scene.night"}, blocking=True
        )
    assert quiet(sim)


async def test_palette(act, rt):
    assert (await act("get_palette"))["palette"]["amber"]["hs"] == [28, 100]
    await act("set_colour", name="mauve", hs=[290, 40], note="Seen in the hall, kept.")
    assert rt.home.palette["mauve"] == {
        "hs": [290.0, 40.0],
        "note": "Seen in the hall, kept.",
    }
    await act("set_colour", name="reading", kelvin=3500)
    report = await act(
        "check_scene",
        scene={"name": "x", "layers": [{"where": {"room": "hall"}, "colour": "mauve"}]},
    )
    assert report["ok"]
    await act("set_colour", name="mauve", remove=True)
    assert "mauve" not in rt.home.palette
    with pytest.raises(ServiceValidationError, match="needs `hs"):
        await act("set_colour", name="nothing")


# ---- Who may call ------------------------------------------------------------------


async def test_actions_are_for_administrators(hass, rt, hass_read_only_user):
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            DOMAIN,
            "get_layout",
            {},
            blocking=True,
            return_response=True,
            context=Context(user_id=hass_read_only_user.id),
        )


async def test_actions_say_when_lightstage_is_not_set_up(hass, entry):
    assert await hass.config_entries.async_unload(entry.entry_id)
    with pytest.raises(ServiceValidationError) as error:
        await hass.services.async_call(
            DOMAIN, "get_layout", {}, blocking=True, return_response=True
        )
    assert error.value.translation_key == "not_set_up"


# ---- The AI tool set ---------------------------------------------------------------


def context(hass_admin_user=None):
    return llm.LLMContext(
        platform="test",
        context=Context(user_id=hass_admin_user.id) if hass_admin_user else Context(),
        language="en",
        assistant="conversation",
        device_id=None,
    )


async def test_tool_set_is_registered_for_admins(hass, rt, hass_admin_user):
    assert DOMAIN in [api.id for api in llm.async_get_apis(hass)]
    with pytest.raises(Unauthorized):
        await llm.async_get_api(hass, DOMAIN, context())
    api = await llm.async_get_api(hass, DOMAIN, context(hass_admin_user))
    assert "check_scene before play_scene" in api.api_prompt
    assert [t.name for t in api.tools] == [f"lightstage__{o.name}" for o in OPERATIONS]
    by_name = {t.name: t for t in api.tools}
    assert by_name["lightstage__check_scene"].annotations.read_only
    assert not by_name["lightstage__play_scene"].annotations.read_only
    assert by_name["lightstage__remove"].annotations.destructive
    assert not by_name["lightstage__save_scene"].annotations.destructive
    assert all(t.integration == DOMAIN and t.title for t in api.tools)
    assert all(not t.annotations.open_world for t in api.tools)


async def test_every_tool_has_a_schema_an_agent_can_read(hass, rt, hass_admin_user):
    """As Home Assistant's MCP server and conversation agents serialise them."""
    api = await llm.async_get_api(hass, DOMAIN, context(hass_admin_user))
    for tool in api.tools:
        schema = probatio.to_openapi(
            tool.parameters,
            custom_serializer=api.custom_serializer,
            openapi_version="3.1.0",
        )
        assert schema["type"] == "object", tool.name
        for name, prop in schema["properties"].items():
            assert prop.get("description"), f"{tool.name}.{name}"
    play = probatio.to_openapi(
        {t.name: t for t in api.tools}["lightstage__play_scene"].parameters
    )
    assert play["required"] == ["scene"]


async def test_an_agent_checks_plays_and_stops(hass, rt, sim, hass_admin_user):
    api = await llm.async_get_api(hass, DOMAIN, context(hass_admin_user))

    tools = {t.name: t for t in api.tools}

    async def tool(name, **args):
        name = f"lightstage__{name}"
        return await tools[name].async_call(
            hass, llm.ToolInput(tool_name=name, tool_args=args), api.llm_context
        )

    room = await tool("describe_room", room="bedroom")
    assert "bedside_left" in room.data["description"] and not room.error
    scene = {
        "name": "Reading in bed",
        "layers": [
            {"where": {"room": "bedroom", "mount": "table"}, "colour": "soft_white"}
        ],
    }
    report = await tool("check_scene", scene=scene)
    assert report.data["ok"] and report.data["layers"][0]["selects"] == [
        "bedside_left",
        "bedside_right",
    ]
    assert quiet(sim)
    played = await tool("play_scene", scene=scene)
    assert played.data["playing"] == "Reading in bed"
    assert hass.states.get("light.example_bedside_left").state == "on"
    stopped = await tool("stop")
    assert stopped.data["stopped"] == "Reading in bed"
    assert hass.states.get("light.example_bedside_left").state == "off"

    # Mistakes come back as words to act on, not as exceptions.
    wrong = await tool("play_scene", scene={"name": "x", "layers": []})
    assert wrong.error and "the scene has no `layers`" in wrong.data["error"]
    wrong = await tool("describe_room", room="Attic!")
    assert wrong.error and wrong.data["error"].startswith("bad arguments")
    wrong = await tool("set_light", label="reading_lamp", at=[1])
    assert wrong.error


async def test_tool_set_goes_when_lightstage_unloads(hass, entry, rt):
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert DOMAIN not in [api.id for api in llm.async_get_apis(hass)]


# ---- Upkeep ------------------------------------------------------------------------


def test_action_descriptions_are_in_step_with_the_operations():
    spec = importlib.util.spec_from_file_location(
        "sync_services", ROOT / "scripts" / "sync_services.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    for name, text in module.build().items():
        assert (PACKAGE / name).read_text() == text, "run scripts/sync_services.py"


def test_operations_that_touch_lights_say_so():
    for operation in OPERATIONS:
        assert operation.description.endswith("."), operation.name
        if operation.lights:
            assert not operation.read_only
        else:
            assert "Touches no light." in operation.description, operation.name
    loud = [o.name for o in OPERATIONS if "TURNS LIGHTS ON" in o.description]
    assert loud == ["identify", "play_scene"]


async def test_moving_scene_from_a_scene_entity_stops_on_stop(hass, act, rt, sim):
    rt.home.scenes["carousel"] = {**EXAMPLE_SCENES["carousel"], "step": 0.5, "fade": 0}
    await hass.services.async_call(
        "scene", "turn_on", {"entity_id": "scene.carousel"}, blocking=True
    )
    assert (await act("status"))["moving"] is True
    await asyncio.sleep(0.6)
    assert (await act("status"))["step"] >= 1
    await act("stop", restore=False)
    assert hass.states.get("light.example_tv_strip").state == "on"
