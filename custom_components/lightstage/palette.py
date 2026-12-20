"""Colours with names, and the arithmetic scenes need on them.

Pure Python: no Home Assistant imports.

A palette maps a name to `{"hs": [hue 0-360, saturation 0-100]}` or
`{"kelvin": N}` for a white, with an optional `note`. A home keeps its own
palette of colours that were judged by eye on its bulbs; this is where it
starts.
"""

from __future__ import annotations

import colorsys
import math
from typing import Any

STARTER_PALETTE: dict[str, dict[str, Any]] = {
    # Whites, warm to cool.
    "candle": {"kelvin": 2200},
    "warm_white": {"kelvin": 2700},
    "soft_white": {"kelvin": 3000},
    "neutral_white": {"kelvin": 4000},
    "cool_white": {"kelvin": 5000},
    "daylight": {"kelvin": 6500},
    # Warm colours.
    "amber": {
        "hs": [28, 100],
        "note": "Warmer than the warmest white. Hue 24 reads red, 31 yellow.",
    },
    "gold": {"hs": [40, 90]},
    "orange": {"hs": [18, 100]},
    "red": {"hs": [0, 100]},
    "crimson": {"hs": [350, 100]},
    # Pinks. Kept towards peach: hue 310 reads as purple on most bulbs.
    "blush": {"hs": [5, 35]},
    "rose": {"hs": [350, 55]},
    "hot_pink": {"hs": [335, 65]},
    "magenta": {"hs": [325, 100]},
    # Cool colours. At the same level these read dimmer than reds: give them
    # a notch more.
    "violet": {"hs": [275, 100]},
    "indigo": {"hs": [245, 100]},
    "blue": {"hs": [230, 100]},
    "dusk_blue": {"hs": [225, 60]},
    "periwinkle": {"hs": [228, 45]},
    "cyan": {"hs": [190, 100]},
    "teal": {"hs": [170, 100]},
    "green": {"hs": [120, 100]},
    "sage": {"hs": [140, 35]},
}

# Colours a person can tell apart and name at a glance, for matching bulbs to
# spots. In the order they are handed out.
IDENTIFY_COLOURS: list[tuple[str, tuple[float, float]]] = [
    ("red", (0, 100)),
    ("green", (120, 100)),
    ("blue", (240, 100)),
    ("yellow", (55, 100)),
    ("pink", (310, 70)),
    ("cyan", (185, 100)),
    ("orange", (25, 100)),
    ("purple", (275, 100)),
]


def validate_palette(palette: Any) -> list[str]:
    """Everything wrong with a palette. Empty when it is sound."""
    if not isinstance(palette, dict):
        return ["the palette must be a mapping of names to colours"]
    problems = []
    for name, entry in palette.items():
        problem = colour_problem(entry)
        if name == "off":
            problems.append("`off` is not a colour name: it means off")
        elif problem:
            problems.append(f"colour `{name}`: {problem}")
    return problems


def colour_problem(entry: Any) -> str | None:
    """What is wrong with one colour, or None."""
    if not isinstance(entry, dict) or ("hs" in entry) == ("kelvin" in entry):
        return "needs `hs: [hue, saturation]` or `kelvin: N`"
    if set(entry) - {"hs", "kelvin", "note"}:
        return "has only `hs` or `kelvin`, and `note`"
    if "kelvin" in entry:
        kelvin = entry["kelvin"]
        if not _number(kelvin) or not 1000 <= kelvin <= 10000:
            return "`kelvin` is from 1000 to 10000"
        return None
    hs = entry["hs"]
    if (
        not isinstance(hs, (list, tuple))
        or len(hs) != 2
        or not all(_number(v) for v in hs)
        or not 0 <= hs[0] <= 360
        or not 0 <= hs[1] <= 100
    ):
        return "`hs` is [hue 0 to 360, saturation 0 to 100]"
    return None


def _number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def kelvin_to_hs(kelvin: float) -> tuple[float, float]:
    """A white as hue and saturation, near enough to mix and to draw."""
    t = min(max(kelvin, 1000), 40000) / 100
    if t <= 66:
        red = 255.0
        green = 99.4708025861 * math.log(t) - 161.1195681661
        blue = 0.0 if t <= 19 else 138.5177312231 * math.log(t - 10) - 305.0447927307
    else:
        red = 329.698727446 * (t - 60) ** -0.1332047592
        green = 288.1221695283 * (t - 60) ** -0.0755148492
        blue = 255.0
    r, g, b = (min(max(v, 0.0), 255.0) / 255 for v in (red, green, blue))
    hue, saturation, _ = colorsys.rgb_to_hsv(r, g, b)
    return round(hue * 360, 1), round(saturation * 100, 1)


def hs_to_rgb(hs: tuple[float, float]) -> tuple[int, int, int]:
    """Hue and saturation at full value, as 0-255 red, green, blue."""
    r, g, b = colorsys.hsv_to_rgb((hs[0] % 360) / 360, hs[1] / 100, 1)
    return round(r * 255), round(g * 255), round(b * 255)


def mix_hs(
    a: tuple[float, float], b: tuple[float, float], t: float
) -> tuple[float, float]:
    """A colour part of the way from a to b, the short way round the wheel."""
    if a[1] == 0:
        a = (b[0], 0)
    if b[1] == 0:
        b = (a[0], 0)
    turn = ((b[0] - a[0] + 180) % 360) - 180
    return (
        round((a[0] + turn * t) % 360, 1),
        round(a[1] + (b[1] - a[1]) * t, 1),
    )


def mix_kelvin(a: float, b: float, t: float) -> int:
    """A white part of the way from a to b, even to the eye (in mireds)."""
    mired = 1e6 / a + (1e6 / b - 1e6 / a) * t
    return round(1e6 / mired)
