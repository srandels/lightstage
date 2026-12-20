"""The player on simulated lights: manners, budget, retries, restore."""

import asyncio

import pytest
from homeassistant.core import Context
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry, async_mock_service

from custom_components.lightstage.compiler import Options, compile_scene
from custom_components.lightstage.example import EXAMPLE_LAYOUT, EXAMPLE_SCENES
from custom_components.lightstage.operations import compile_for
from custom_components.lightstage.palette import STARTER_PALETTE
from custom_components.lightstage.player import Timing

FAST = Timing(settle=0.01, retry_pause=0.01, retries=2, off_grace=0.05, first_fade=0)


@pytest.fixture
def rt(entry):
    """The runtime, with a player that does not wait for real bulbs."""
    runtime = entry.runtime_data
    runtime.player.timing = FAST
    runtime.player.commands_per_second = 1000
    return runtime


def scene(rt, layers, **more):
    return compile_for(rt, {"name": "Test", "layers": layers, **more})


async def turn(hass, entity, on=True, **data):
    await hass.services.async_call(
        "light",
        "turn_on" if on else "turn_off",
        {"entity_id": entity, **data},
        blocking=True,
        context=Context(),
    )


def level(hass, entity):
    state = hass.states.get(entity)
    return state.attributes.get("brightness") if state.state == "on" else 0


async def test_play_sets_the_lights_and_only_those(hass, rt, sim):
    compiled = compile_for(rt, EXAMPLE_SCENES["evening"])
    result = await rt.player.async_play(compiled)
    assert result["playing"] == "Evening" and result["lights"] == 15
    assert result["not_as_asked"] == [] and result["moving"] is False
    strip = hass.states.get("light.example_tv_strip")
    assert strip.attributes["brightness"] == 64
    assert strip.attributes["hs_color"] == (225.0, 60.0)
    can = hass.states.get("light.example_living_can_3")
    assert (can.attributes["brightness"], can.attributes["color_temp_kelvin"]) == (
        153,
        2700,
    )
    assert hass.states.get("light.example_chandelier_1").attributes["hs_color"] == (
        28.0,
        100.0,
    )
    # Lights no layer mentions, and lights a layer leaves, got no command.
    for untouched in (
        "light.example_reading_lamp",
        "light.example_island_pendant_1",
        "light.example_hall_light",
        "light.example_bedside_left",
    ):
        assert sim[untouched].commands == []
        assert hass.states.get(untouched).state == "off"
    # The first frame is painted twice: bulbs sometimes miss the first command.
    assert len(sim["light.example_tv_strip"].commands) == 2
    assert rt.player.status()["playing"] == "Evening"


async def test_stop_puts_the_lights_back(hass, rt, sim):
    await turn(hass, "light.example_tv_strip", brightness=200, hs_color=[10, 90])
    await turn(
        hass, "light.example_living_can_1", brightness=90, color_temp_kelvin=4000
    )
    await rt.player.async_play(compile_for(rt, EXAMPLE_SCENES["evening"]))
    assert level(hass, "light.example_tv_strip") == 64

    result = await rt.player.async_stop()
    assert result["stopped"] == "Evening" and len(result["restored"]) == 15
    strip = hass.states.get("light.example_tv_strip")
    assert strip.attributes["brightness"] == 200
    assert strip.attributes["hs_color"] == (10.0, 90.0)
    can = hass.states.get("light.example_living_can_1")
    assert (can.attributes["brightness"], can.attributes["color_temp_kelvin"]) == (
        90,
        4000,
    )
    # What was off is off again.
    assert hass.states.get("light.example_chandelier_2").state == "off"
    assert rt.player.status() == {"playing": None, "last_stop": "it was stopped"}
    assert (await rt.player.async_stop())["stopped"] is None


async def test_stop_can_hold(hass, rt):
    await rt.player.async_play(compile_for(rt, EXAMPLE_SCENES["night"]))
    result = await rt.player.async_stop(restore=False)
    assert result["restored"] == []
    assert level(hass, "light.example_bedside_left") == 2


async def test_a_second_scene_keeps_the_first_snapshot(hass, rt):
    await turn(hass, "light.example_bedside_left", brightness=180)
    await rt.player.async_play(compile_for(rt, EXAMPLE_SCENES["night"]))
    await rt.player.async_play(
        scene(rt, [{"where": {"room": "bedroom"}, "colour": "red", "level": 30}])
    )
    assert level(hass, "light.example_bedside_left") == 76
    await rt.player.async_stop()
    # Back to before the first scene, not to the first scene.
    assert level(hass, "light.example_bedside_left") == 180
    assert level(hass, "light.example_bedroom_ceiling") == 0
    assert level(hass, "light.example_hall_light") == 0


async def test_a_refused_scene_never_reaches_a_light(hass, rt, sim):
    bad = scene(rt, [{"where": {"room": "attic"}, "colour": "red"}])
    assert not bad.ok
    with pytest.raises(ValueError, match="no room called `attic`"):
        await rt.player.async_play(bad)
    assert all(light.commands == [] for light in sim.values())
    assert not rt.player.playing


async def test_same_paint_goes_through_the_group(hass, rt, sim):
    compiled = scene(rt, [{"where": {"fixture": "chandelier"}, "colour": "amber"}])
    await rt.player.async_play(compiled)
    assert len(sim["light.example_chandelier"].commands) == 2
    assert sim["light.example_chandelier_1"].commands == []
    assert level(hass, "light.example_chandelier_5") == 128


async def test_a_bulb_that_does_not_answer_is_asked_again(hass, rt, sim):
    lamp = sim["light.example_bedside_left"]
    lamp.fail_next = 2
    result = await rt.player.async_play(compile_for(rt, EXAMPLE_SCENES["night"]))
    assert result["not_as_asked"] == []
    assert level(hass, "light.example_bedside_left") == 2
    assert len(lamp.commands) >= 3


async def test_a_bulb_that_never_answers_is_reported(hass, rt, sim, caplog):
    lamp = sim["light.example_hall_light"]
    lamp.fail_next = 99
    result = await rt.player.async_play(compile_for(rt, EXAMPLE_SCENES["night"]))
    assert result["not_as_asked"] == [
        "hall_light (light.example_hall_light): should be on, is off"
    ]
    assert "light.example_hall_light did not answer after 3 tries" in caplog.text
    # The others were still set.
    assert level(hass, "light.example_bedside_right") == 2


async def test_commands_are_paced_to_the_budget(hass, rt, sim):
    rt.player.commands_per_second = 20  # one every 50 ms
    compiled = scene(
        rt,
        [
            {
                "where": {"fixture": "kitchen_cans"},
                "pattern": ["red", "gold", "green", "blue"],
            }
        ],
    )
    assert len(compiled.calls[0]) == 4
    started = hass.loop.time()
    await rt.player.async_play(compiled)
    # Two paintings of four commands: eight commands, seven gaps of 50 ms.
    assert hass.loop.time() - started >= 0.33


async def test_moving_scene_steps_and_stops(hass, rt, sim):
    compiled = compile_for(rt, EXAMPLE_SCENES["carousel"])
    compiled.step, compiled.fade = 0.05, 0
    result = await rt.player.async_play(compiled)
    assert result["moving"] is True
    first = hass.states.get("light.example_chandelier_1").attributes["hs_color"]
    await asyncio.sleep(0.08)
    assert rt.player.status()["step"] >= 1 and rt.player.status()["moving"]
    assert hass.states.get("light.example_chandelier_1").attributes["hs_color"] != first
    await asyncio.sleep(0.2)
    assert rt.player.status()["step"] >= 3
    await rt.player.async_stop()
    count = len(sim["light.example_tv_strip"].commands)
    await asyncio.sleep(0.12)
    assert len(sim["light.example_tv_strip"].commands) == count  # it really stopped
    assert hass.states.get("light.example_chandelier_1").state == "off"


async def test_once_sets_only_the_first_step(hass, rt, sim):
    compiled = compile_for(rt, EXAMPLE_SCENES["carousel"])
    compiled.step = 0.05
    result = await rt.player.async_play(compiled, once=True)
    assert result["moving"] is False
    count = len(sim["light.example_tv_strip"].commands)
    await asyncio.sleep(0.12)
    assert len(sim["light.example_tv_strip"].commands) == count


async def test_late_frames_are_skipped_not_queued(hass, rt, sim):
    """A network slower than the scene falls behind once, not further each step."""
    compiled = compile_for(rt, EXAMPLE_SCENES["carousel"])
    compiled.step, compiled.fade = 0.05, 0
    await rt.player.async_play(compiled)
    rt.player.commands_per_second = 12  # a frame of 3 commands now takes 0.17 s
    await asyncio.sleep(0.6)
    status = rt.player.status()
    assert status["skipped_steps"] >= 3
    # Still on the clock: about 12 steps of 50 ms have gone by.
    assert 8 <= status["step"] <= 14
    await rt.player.async_stop(restore=False)


async def test_time_up_leaves_the_lights(hass, rt):
    compiled = compile_for(rt, EXAMPLE_SCENES["carousel"])
    compiled.step, compiled.fade, compiled.lasts = 0.03, 0, 0.1 / 60
    await rt.player.async_play(compiled)
    await asyncio.sleep(0.25)
    assert rt.player.status() == {"playing": None, "last_stop": "its time was up"}
    assert hass.states.get("light.example_tv_strip").state == "on"


async def test_switching_a_light_off_stops_the_scene(hass, rt, sim):
    await turn(hass, "light.example_tv_strip", brightness=200)
    compiled = compile_for(rt, EXAMPLE_SCENES["carousel"])
    compiled.step, compiled.fade = 0.05, 0
    await rt.player.async_play(compiled)
    await turn(hass, "light.example_chandelier_3", on=False)
    await hass.async_block_till_done()
    await asyncio.sleep(0.02)
    assert rt.player.status() == {
        "playing": None,
        "last_stop": "light.example_chandelier_3 was switched off",
    }
    count = len(sim["light.example_chandelier_1"].commands)
    await asyncio.sleep(0.12)
    assert len(sim["light.example_chandelier_1"].commands) == count
    # Nothing was put back or turned back on: the person wanted it off.
    assert hass.states.get("light.example_chandelier_3").state == "off"
    assert level(hass, "light.example_tv_strip") != 200


async def test_the_scene_turning_a_light_off_does_not_stop_it(hass, rt):
    compiled = scene(
        rt,
        [{"where": {"fixture": "bedside_left"}, "sequence": ["red", "off"]}],
        step=1,
    )
    compiled.step, compiled.fade = 0.04, 0
    await rt.player.async_play(compiled)
    await asyncio.sleep(0.2)
    assert rt.player.status()["playing"] == "Test"
    assert rt.player.status()["step"] >= 3
    await rt.player.async_stop()


async def test_switching_off_a_light_the_scene_has_off_is_ignored(hass, rt):
    compiled = scene(
        rt,
        [
            {"where": {"fixture": "bedside_left"}, "colour": "red"},
            {"where": {"fixture": "bedside_right"}, "colour": "off"},
        ],
    )
    await turn(hass, "light.example_bedside_right")
    await rt.player.async_play(compiled)
    await asyncio.sleep(0.06)  # past the grace after our own turn-off
    await turn(hass, "light.example_bedside_right")
    await turn(hass, "light.example_bedside_right", on=False)
    await hass.async_block_till_done()
    assert rt.player.playing


async def test_adaptive_lighting_is_asked_to_stand_aside(hass, rt, entry):
    calls = async_mock_service(hass, "adaptive_lighting", "set_manual_control")
    al = MockConfigEntry(
        domain="adaptive_lighting",
        data={"name": "bedroom"},
        options={
            "lights": [
                "light.example_bedside_left",
                "light.example_bedside_right",
                "light.example_reading_lamp",
            ]
        },
    )
    al.add_to_hass(hass)
    registry = er.async_get(hass)
    for suffix in ("", "_sleep_mode", "_adapt_color", "_adapt_brightness"):
        registry.async_get_or_create(
            "switch",
            "adaptive_lighting",
            f"bedroom{suffix}",
            suggested_object_id=f"adaptive_lighting_bedroom{suffix}",
            config_entry=al,
        )
    result = await rt.player.async_play(compile_for(rt, EXAMPLE_SCENES["night"]))
    assert result["adaptive_lighting_standing_aside"] == [
        "switch.adaptive_lighting_bedroom"
    ]
    assert calls[0].data == {
        "entity_id": "switch.adaptive_lighting_bedroom",
        # Only the lights in play: the reading lamp stays Adaptive Lighting's.
        "lights": ["light.example_bedside_left", "light.example_bedside_right"],
        "manual_control": True,
    }
    await rt.player.async_stop()
    assert calls[-1].data["manual_control"] is False and len(calls) == 2


async def test_no_adaptive_lighting_is_fine(hass, rt):
    result = await rt.player.async_play(compile_for(rt, EXAMPLE_SCENES["night"]))
    assert "adaptive_lighting_standing_aside" not in result


async def test_show_and_blink_put_the_lights_back(hass, rt, sim):
    from custom_components.lightstage.compiler import Paint

    await turn(hass, "light.example_bedside_left", brightness=77)
    silent = await rt.player.async_show(
        "identifying bulbs",
        {
            "light.example_bedside_left": Paint(128, hs=(0, 100), name="red"),
            "light.example_bedside_right": Paint(128, hs=(120, 100), name="green"),
        },
        seconds=0.05,
    )
    assert silent == []
    assert hass.states.get("light.example_bedside_right").attributes["hs_color"] == (
        120.0,
        100.0,
    )
    await asyncio.sleep(0.1)
    await hass.async_block_till_done()
    assert level(hass, "light.example_bedside_left") == 77
    assert hass.states.get("light.example_bedside_right").state == "off"
    assert rt.player.last_stop == "identifying was over"

    await rt.player.async_blink("light.example_bedside_left", times=2, period=0.02)
    commands = sim["light.example_bedside_left"].commands[-5:]
    assert [c["on"] for c in commands] == [True, False, True, False, True]
    assert level(hass, "light.example_bedside_left") == 77


async def test_unload_lets_go_without_touching_lights(hass, rt, entry, sim):
    compiled = compile_for(rt, EXAMPLE_SCENES["carousel"])
    compiled.step = 0.05
    await rt.player.async_play(compiled)
    count = len(sim["light.example_tv_strip"].commands)
    assert await hass.config_entries.async_unload(entry.entry_id)
    await asyncio.sleep(0.12)
    assert len(sim["light.example_tv_strip"].commands) == count
    assert sim["light.example_tv_strip"].is_on


def test_compile_for_uses_what_the_lights_can_do(hass, rt):
    compiled = compile_for(rt, EXAMPLE_SCENES["night"])
    assert compiled.cannot == [
        "hall_light: cannot show colour (amber); it gets the level only"
    ]
    assert set(compiled.cost) == {"lightstage"}  # the network is the integration
    plain = compile_scene(
        EXAMPLE_SCENES["night"], EXAMPLE_LAYOUT, STARTER_PALETTE, options=Options()
    )
    assert plain.cannot == []
