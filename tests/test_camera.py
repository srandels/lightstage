"""Reading which bulb is which from a video, on videos made up here.

A made-up video is a dim room with bulbs as soft bright discs. Each bulb
follows the pattern with its own lag, lights the room a little, and the
camera adds grain and a small shake. No real video is used anywhere.
"""

from __future__ import annotations

import numpy as np
import pytest

from custom_components.lightstage.camera import (
    CameraError,
    make_pattern,
    read_frames,
    shrink,
)

WIDE, TALL, RATE = 320, 240, 12


def film(
    pattern,
    bulbs,
    *,
    before=1.7,
    after=1.0,
    shake=1.5,
    grain=0.01,
    lag=0.5,
    wash=0.03,
    exposure=0.0,
    extra=None,
    seed=7,
):
    """Frames and times of a room where `bulbs` run `pattern`.

    `bulbs` maps an entity to (x, y, radius, brightness) in pixels.
    `exposure` is how strongly the camera brightens a dark room.
    `extra(t, picture)` may draw anything else into a frame.
    """
    rng = np.random.default_rng(seed)
    ys, xs = np.mgrid[0:TALL, 0:WIDE]
    lags = {entity: rng.uniform(0.05, lag) for entity in bulbs}
    frames, times = [], []
    total = before + pattern.seconds + after
    for index in range(int(total * RATE)):
        t = index / RATE
        dx, dy = rng.normal(0, shake, 2) if shake else (0, 0)
        picture = np.full((TALL, WIDE), 0.08, dtype=np.float32)
        lit = 0
        for entity, (x, y, radius, bright) in bulbs.items():
            step = int((t - before - lags[entity]) // pattern.step_seconds)
            # Before and after the pattern the lights are as the room had them.
            on = entity in pattern.on_at(step) if 0 <= step < pattern.steps else True
            if on:
                lit += 1
                far = np.hypot(xs - x - dx, ys - y - dy)
                picture += bright * np.exp(-((far / radius) ** 2))
        picture += wash * lit
        if extra:
            extra(t, picture)
        gain = 1.0 + exposure * (1 - lit / len(bulbs))
        picture = picture * gain + rng.normal(0, grain, picture.shape)
        frames.append(shrink(np.clip(picture, 0, 1)))
        times.append(t)
    return frames, times


def ring(count, radius=8, bright=0.9):
    """Bulbs spread over the picture, three to a row."""
    return {
        f"light.bulb_{n + 1}": (60 + 100 * (n % 3), 40 + 55 * (n // 3), radius, bright)
        for n in range(count)
    }


def places(reading):
    return {s.entity: (s.x * WIDE, s.y * TALL) for s in reading.seen}


# ---- The pattern -------------------------------------------------------------


def test_a_pattern_starts_with_a_flash_and_gives_each_light_its_own_word():
    pattern = make_pattern([f"light.l{n}" for n in range(24)], 2.0)
    assert (pattern.bits, pattern.steps, pattern.seconds) == (5, 9, 18.0)
    assert pattern.on_at(0) == [] and len(pattern.on_at(1)) == 24
    assert pattern.on_at(2) == []
    words = {pattern.word(entity) for entity in pattern.entities}
    assert len(words) == 24
    for word in words:
        assert any(word[:-1])  # on at least once after the flash
        assert sum(word) % 2 == 0  # the last step makes the count even
    # Any two words differ in two steps or more, so one misread shows.
    assert (
        min(
            sum(a != b for a, b in zip(one, two, strict=True))
            for one in words
            for two in words
            if one != two
        )
        >= 2
    )
    assert make_pattern(["light.only"]).steps == 5


def test_a_pattern_that_makes_no_sense_is_refused():
    with pytest.raises(CameraError, match="at least one"):
        make_pattern([])
    with pytest.raises(CameraError, match="twice"):
        make_pattern(["light.a", "light.a"])


def test_shrinking_keeps_the_picture_and_takes_colour_or_bytes():
    colour = np.zeros((480, 640, 3), dtype=np.uint8)
    colour[100:140, 300:340] = 255
    small = shrink(colour)
    assert small.shape == (80, 106) and small.max() == pytest.approx(1.0)
    row, column = np.unravel_index(small.argmax(), small.shape)
    assert (row, column) == (pytest.approx(19, abs=3), pytest.approx(52, abs=3))


# ---- Reading -----------------------------------------------------------------


def test_every_bulb_is_found_where_it_is():
    bulbs = ring(9)
    pattern = make_pattern(list(bulbs), 1.5)
    reading = read_frames(*film(pattern, bulbs), pattern)
    assert reading.missing == [] and reading.notes == []
    assert reading.starts_at == pytest.approx(1.7, abs=0.6)
    found = places(reading)
    for entity, (x, y, _, _) in bulbs.items():
        assert found[entity] == (pytest.approx(x, abs=6), pytest.approx(y, abs=6))
    assert all(light.sure > 0.5 for light in reading.seen)


def test_twenty_four_bulbs_in_one_video():
    bulbs = {
        f"light.b{n}": (30 + 52 * (n % 6), 35 + 55 * (n // 6), 6, 0.9)
        for n in range(24)
    }
    pattern = make_pattern(list(bulbs), 1.0)
    reading = read_frames(*film(pattern, bulbs, lag=0.3), pattern)
    assert reading.missing == []
    found = places(reading)
    for entity, (x, y, _, _) in bulbs.items():
        assert found[entity] == (pytest.approx(x, abs=6), pytest.approx(y, abs=6))


def test_two_bulbs_side_by_side_are_told_apart():
    bulbs = {
        "light.left": (150, 100, 7, 0.9),
        "light.right": (172, 100, 7, 0.9),
        "light.far": (60, 190, 7, 0.9),
    }
    pattern = make_pattern(list(bulbs), 1.5)
    found = places(read_frames(*film(pattern, bulbs), pattern))
    assert found["light.left"][0] < 161 < found["light.right"][0]
    assert found["light.left"][0] == pytest.approx(148, abs=8)
    assert found["light.right"][0] == pytest.approx(174, abs=8)


def test_a_reflection_is_not_taken_for_the_bulb():
    bulbs = ring(4)
    pattern = make_pattern(list(bulbs), 1.5)
    x, y, _, _ = bulbs["light.bulb_2"]

    def mirror(t, picture):
        # A dimmer copy of bulb 2, low in the picture, as in a table top.
        step = int((t - 1.7 - 0.2) // pattern.step_seconds)
        if 0 <= step < pattern.steps and "light.bulb_2" in pattern.on_at(step):
            ys, xs = np.mgrid[0:TALL, 0:WIDE]
            picture += 0.35 * np.exp(-((np.hypot(xs - x, ys - 215) / 9) ** 2))

    reading = read_frames(*film(pattern, bulbs, extra=mirror), pattern)
    assert places(reading)["light.bulb_2"] == (
        pytest.approx(x, abs=6),
        pytest.approx(y, abs=6),
    )
    assert "reflections" in reading.notes[0]


def test_what_only_changed_with_the_flash_is_not_a_light():
    bulbs = ring(3)
    pattern = make_pattern(list(bulbs), 1.5)

    def screen(t, picture):
        # A screen that happens to be bright during the flash and never again.
        if 1.7 + 1.5 <= t < 1.7 + 3.0:
            picture[180:220, 20:80] += 0.6

    reading = read_frames(*film(pattern, bulbs, extra=screen), pattern)
    assert sorted(places(reading)) == sorted(bulbs)
    assert all(y < 170 for _, y in places(reading).values())


def test_a_bulb_out_of_the_picture_is_said_to_be_missing():
    bulbs = ring(4)
    pattern = make_pattern([*bulbs, "light.in_the_hall"], 1.5)
    reading = read_frames(*film(pattern, bulbs), pattern)
    assert reading.missing == ["light.in_the_hall"]
    assert len(reading.seen) == 4


def test_a_camera_that_brightens_a_dark_room_still_reads():
    bulbs = ring(6)
    pattern = make_pattern(list(bulbs), 1.5)
    reading = read_frames(*film(pattern, bulbs, exposure=1.0), pattern)
    assert reading.missing == []


def test_dim_bulbs_behind_shades_in_a_bright_room():
    bulbs = ring(6, radius=14, bright=0.25)

    def daylight(t, picture):
        picture += 0.45

    pattern = make_pattern(list(bulbs), 1.5)
    reading = read_frames(*film(pattern, bulbs, extra=daylight), pattern)
    assert reading.missing == []


# ---- Videos that cannot be read ----------------------------------------------


def test_a_video_with_no_flash_says_so():
    bulbs = ring(3)
    pattern = make_pattern(list(bulbs), 1.5)
    frames, times = film(pattern, bulbs)
    still = [frames[0]] * len(frames)
    with pytest.raises(CameraError, match="no flash was found"):
        read_frames(still, times, pattern)


def test_a_video_that_is_too_short_says_so():
    bulbs = ring(3)
    pattern = make_pattern(list(bulbs), 1.5)
    frames, times = film(pattern, bulbs)
    with pytest.raises(CameraError, match="does not hold all of it"):
        read_frames(frames[:40], times[:40], pattern)
    with pytest.raises(CameraError, match="too few frames"):
        read_frames(frames[:3], times[:3], pattern)
