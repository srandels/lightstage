"""Which bulb is which, read from a video of the lights running a pattern.

The lights step through a pattern while a phone films them. This module
makes the pattern and reads it back from the frames. It plays nothing and
opens no file: frames come in as arrays of brightness, and what comes out
is where in the picture each bulb was seen.

The pattern, one step after another, each held for the same time:

    off, on, off     every light together: the flash the reading lines up on
    one step a bit   a light is on where its number has a 1, highest bit first
    one more         on where that makes the count of its on steps even

Each light's number starts at 1, so every light is on in at least one step
after the flash, and something that only changed with the flash (a screen,
a door) is not taken for a light. The last step catches a single misread.
About nine steps cover 24 lights.

Reading it back is done for each small patch of the picture on its own.
Lights also light the room, so what the whole room rose by is taken off
first. A patch that got brighter with the flash is followed through the
steps; in
each it is either near its bright or near its dark, and those are its bits.
Patches where two lights mix sit in between and are dropped, so two bulbs
in one fixture are told apart wherever one of them outshines the other.

What this has not met: a real video. A phone that changes its exposure as
the room darkens, and a hand that moves, are the two things most likely to
trouble it. Lock the exposure and rest the phone on something.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np

LEAD = (False, True, False)

# A patch must be this far from the middle, in every step, to be believed.
_MARGIN = 0.22
# The fewest patches that make a light, and the longest side frames are
# shrunk to before reading.
_FEWEST = 2
LONGEST_SIDE = 120


class CameraError(ValueError):
    """The frames could not be read, in words a person can act on."""


@dataclass(frozen=True)
class Pattern:
    """The steps a set of lights goes through."""

    entities: tuple[str, ...]
    step_seconds: float

    @property
    def bits(self) -> int:
        return max(1, len(self.entities).bit_length())

    @property
    def steps(self) -> int:
        return len(LEAD) + self.bits + 1

    @property
    def seconds(self) -> float:
        return self.steps * self.step_seconds

    def word(self, entity: str) -> tuple[bool, ...]:
        """Whether a light is on in each step after the flash."""
        number = self.entities.index(entity) + 1
        bits = [bool(number >> place & 1) for place in reversed(range(self.bits))]
        return (*bits, sum(bits) % 2 == 1)

    def on_at(self, step: int) -> list[str]:
        """The lights that are on in a step, counting from 0."""
        if step < len(LEAD):
            return list(self.entities) if LEAD[step] else []
        place = step - len(LEAD)
        return [entity for entity in self.entities if self.word(entity)[place]]

    def as_dict(self) -> dict[str, Any]:
        return {"entities": list(self.entities), "step_seconds": self.step_seconds}


def make_pattern(entities: list[str], step_seconds: float = 2.0) -> Pattern:
    """A pattern for these lights."""
    if not entities:
        raise CameraError("a pattern needs at least one light")
    if len(set(entities)) != len(entities):
        raise CameraError("a light is named twice")
    if step_seconds <= 0:
        raise CameraError("a step must last some time")
    return Pattern(tuple(entities), float(step_seconds))


@dataclass
class Seen:
    """A light found in the picture."""

    entity: str
    x: float  # across the picture, 0 at the left edge and 1 at the right
    y: float  # down the picture, 0 at the top and 1 at the bottom
    size: float  # the share of the picture it covers
    sure: float  # 0 to 1: how far from doubt its weakest step was

    def as_dict(self) -> dict[str, Any]:
        return {
            "entity": self.entity,
            "x": round(self.x, 3),
            "y": round(self.y, 3),
            "size": round(self.size, 4),
            "sure": round(self.sure, 2),
        }


@dataclass
class Reading:
    """What a video showed."""

    seen: list[Seen]
    missing: list[str]  # lights the pattern ran that were not found
    starts_at: float  # seconds into the video where the pattern began
    notes: list[str]

    def as_dict(self) -> dict[str, Any]:
        return {
            "seen": [light.as_dict() for light in self.seen],
            "missing": self.missing,
            "starts_at": round(self.starts_at, 2),
            "notes": self.notes,
        }


def shrink(frame: np.ndarray, longest: int = LONGEST_SIDE) -> np.ndarray:
    """A frame as brightness, 0 to 1, averaged down to small patches.

    Averaging is also what forgives a hand that moves a little: a bulb that
    wanders a few pixels stays in the same patch.
    """
    frame = np.asarray(frame)
    if frame.ndim == 3:
        frame = frame[..., :3].mean(axis=2)
    if frame.ndim != 2 or 0 in frame.shape:
        raise CameraError("a frame must be a picture")
    frame = frame.astype(np.float32)
    if frame.max(initial=0) > 1.0:
        frame /= 255.0
    block = max(1, -(-max(frame.shape) // longest))
    tall, wide = (frame.shape[0] // block) * block, (frame.shape[1] // block) * block
    if not tall or not wide:
        raise CameraError("a frame is too small to read")
    return (
        frame[:tall, :wide]
        .reshape(tall // block, block, wide // block, block)
        .mean(axis=(1, 3))
    )


def _held(frames: np.ndarray, times: np.ndarray, start: float, step: float) -> Any:
    """The picture a step settled on: the middle of its frames, late in the step.

    The first half of a step is left out, since bulbs take their time.
    """
    inside = (times >= start + 0.5 * step) & (times <= start + 0.95 * step)
    if not inside.any():
        return None
    return np.median(frames[inside], axis=0)


def _find_start(
    frames: np.ndarray, times: np.ndarray, pattern: Pattern
) -> tuple[float, np.ndarray]:
    """When the pattern began, and which patches the flash lit.

    Tries each moment the pattern could have begun and keeps the one where
    off, on, off stands out most.
    """
    step = pattern.step_seconds
    last = times[-1] - pattern.seconds * 0.98
    if last < times[0] - 1e-6:
        raise CameraError(
            f"the video is {times[-1] - times[0]:.0f} s long and the pattern "
            f"takes {pattern.seconds:.0f} s: it does not hold all of it"
        )
    best: tuple[float, float, np.ndarray] | None = None
    for start in np.arange(times[0], max(last, times[0]) + 1e-6, step / 8):
        dark, lit, dark_again = (
            _held(frames, times, start + place * step, step) for place in range(3)
        )
        if dark is None or lit is None or dark_again is None:
            continue
        rise = lit - np.maximum(dark, dark_again)
        # How much brighter the brightest patches got.
        score = float(np.sort(rise, axis=None)[-max(4, rise.size // 200) :].mean())
        if best is None or score > best[0]:
            best = (score, float(start), rise)
    if best is None or best[0] < 0.08:
        raise CameraError(
            "no flash was found in the video: every light going on together, "
            "then off. Film from before the pattern starts, with the lights in "
            "the picture."
        )
    return best[1], best[2]


def _groups(mask: np.ndarray) -> list[np.ndarray]:
    """Patches that touch, as lists of (row, column)."""
    todo = {(int(r), int(c)) for r, c in np.argwhere(mask)}
    out = []
    while todo:
        stack = [todo.pop()]
        group = []
        while stack:
            r, c = stack.pop()
            group.append((r, c))
            for near in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if near in todo:
                    todo.remove(near)
                    stack.append(near)
        out.append(np.array(group))
    return out


def read_frames(
    frames: list[np.ndarray] | np.ndarray, times: list[float], pattern: Pattern
) -> Reading:
    """Find each light of a pattern in the frames of a video.

    `frames` are pictures as `shrink` returns them, all the same size, and
    `times` says when each was taken, in seconds.
    """
    stack = np.asarray(frames, dtype=np.float32)
    when = np.asarray(times, dtype=np.float64)
    if stack.ndim != 3 or len(stack) != len(when) or len(stack) < pattern.steps:
        raise CameraError("too few frames to read a pattern from")
    if np.any(np.diff(when) < 0):
        raise CameraError("the frames are not in order")

    step = pattern.step_seconds
    start, rise = _find_start(stack, when, pattern)
    dark = np.minimum(
        _held(stack, when, start, step), _held(stack, when, start + 2 * step, step)
    )
    # Lights also light the room. Most of a picture is room, so the middle
    # patch says how much the whole room rose, and that is taken off: what
    # is left is the light itself.
    room = max(0.0, float(np.median(rise)))
    direct = rise - room
    # A patch counts if the flash lit it clearly, next to the brightest.
    lively = direct > max(0.06, 0.15 * float(direct.max()))

    words = np.zeros((pattern.bits + 1, *rise.shape), dtype=bool)
    doubt = np.ones(rise.shape, dtype=np.float32)
    for place in range(pattern.bits + 1):
        held = _held(stack, when, start + (len(LEAD) + place) * step, step)
        if held is None:
            raise CameraError("the video ends before the pattern does")
        room_now = float(np.median(held - dark))
        level = np.where(
            lively, (held - dark - room_now) / np.where(lively, direct, 1), 0.0
        )
        words[place] = level > 0.5
        doubt = np.minimum(doubt, np.abs(level - 0.5))
    clear = lively & (doubt > _MARGIN)

    number = np.zeros(rise.shape, dtype=np.int32)
    for place in range(pattern.bits):
        number = number * 2 + words[place]
    even = words.sum(axis=0) % 2 == 0
    valid = clear & even & (number >= 1) & (number <= len(pattern.entities))

    seen: list[Seen] = []
    strays = 0
    tall, wide = rise.shape
    for index, entity in enumerate(pattern.entities, 1):
        groups = [g for g in _groups(valid & (number == index)) if len(g) >= _FEWEST]
        if not groups:
            continue

        def weight(group: np.ndarray) -> float:
            return float(rise[group[:, 0], group[:, 1]].sum())

        groups.sort(key=weight, reverse=True)
        strays += len(groups) - 1  # a reflection, or the same light seen twice
        main = groups[0]
        pull = rise[main[:, 0], main[:, 1]]
        seen.append(
            Seen(
                entity=entity,
                x=float(((main[:, 1] + 0.5) * pull).sum() / pull.sum() / wide),
                y=float(((main[:, 0] + 0.5) * pull).sum() / pull.sum() / tall),
                size=len(main) / rise.size,
                sure=float(min(1.0, np.median(doubt[main[:, 0], main[:, 1]]) / 0.5)),
            )
        )

    notes = []
    if strays:
        notes.append(
            f"{strays} more bright places carried a light's pattern, most "
            "likely reflections; the brightest place was kept for each light."
        )
    missing = [e for e in pattern.entities if e not in {s.entity for s in seen}]
    if len(missing) > len(seen):
        notes.append(
            "Most of the lights were not found. Rest the phone on something, "
            "lock its exposure, and keep the lights in the picture."
        )
    return Reading(seen=seen, missing=missing, starts_at=start, notes=notes)
