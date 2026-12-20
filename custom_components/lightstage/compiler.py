"""The scene compiler: a scene and a layout in, frames out.

Pure Python: no Home Assistant imports. The preview, the live run and the
saved scene all come from `compile_scene`, so they cannot differ.

A scene selects lights by place and character, orders them, and paints them
in layers; a later layer repaints an earlier one. The format is described in
docs/design.md and, field by field, in docs/scenes.md.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any

from .layout import BEAMS, MOUNTS, ROLES, Layout, LayoutError, Spot
from .palette import colour_problem, kelvin_to_hs, mix_hs, mix_kelvin

SCENE_VERSION = 1

DEFAULT_LEVEL = 50.0  # percent, when a scene says nothing
DEFAULT_FADE = 2.0  # seconds
DEFAULT_LASTS = 180  # minutes a moving scene runs

_SCENE_KEYS = {
    "version", "name", "description", "icon", "step", "fade", "lasts", "level",
    "levels", "layers",
}  # fmt: skip
_LAYER_KEYS = {
    "where", "order", "colour", "pattern", "gradient", "sequence", "leave",
    "shift", "hold", "level",
}  # fmt: skip
_WHERE_KEYS = {
    "all", "floor", "room", "fixture", "role", "mount", "beam", "x_min", "x_max",
    "y_min", "y_max", "above", "below", "nearest", "within", "except",
}  # fmt: skip
_PAINTS = ("colour", "pattern", "gradient", "sequence", "leave")
_AXES = ("x", "y", "z", "-x", "-y", "-z")


@dataclass(frozen=True)
class Caps:
    """What one light can do, as read from Home Assistant."""

    colour: bool = True
    white: bool = True
    dim: bool = True
    min_kelvin: int = 2000
    max_kelvin: int = 6500
    network: str = "lights"


@dataclass(frozen=True)
class Options:
    """What the home allows."""

    commands_per_second: float = 4.0
    min_brightness: int = 2  # of 255: the lowest level that holds
    max_frames: int = 240


@dataclass(frozen=True)
class Paint:
    """What one light is set to. Brightness 0 is off."""

    brightness: int
    hs: tuple[float, float] | None = None
    kelvin: int | None = None
    name: str = ""

    def text(self) -> str:
        """The paint in a few characters, for tables."""
        if not self.brightness:
            return "off"
        return f"{self.name or 'on'}@{self.brightness}"

    def as_dict(self) -> dict[str, Any]:
        """The paint as plain data."""
        out: dict[str, Any] = {"brightness": self.brightness}
        if self.brightness and self.hs is not None:
            out["hs"] = list(self.hs)
        if self.brightness and self.kelvin is not None:
            out["kelvin"] = self.kelvin
        if self.name:
            out["name"] = self.name
        return out


@dataclass(frozen=True)
class Call:
    """One command: these lights get this paint."""

    entities: tuple[str, ...]
    paint: Paint
    network: str = "lights"


@dataclass
class Compiled:
    """A compiled scene: its frames, and everything `check` reports."""

    name: str
    step: float | None
    fade: float
    lasts: float
    frames: list[dict[str, Paint]] = field(default_factory=list)
    calls: list[list[Call]] = field(default_factory=list)
    problems: list[str] = field(default_factory=list)
    waiting: list[str] = field(default_factory=list)
    cannot: list[str] = field(default_factory=list)
    layers: list[dict[str, Any]] = field(default_factory=list)
    cost: dict[str, dict[str, Any]] = field(default_factory=dict)
    left_alone: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    labels: dict[str, str] = field(default_factory=dict)
    fixtures: dict[str, str] = field(default_factory=dict)

    @property
    def ok(self) -> bool:
        """Whether the scene can be played."""
        return not self.problems

    @property
    def moves(self) -> bool:
        """Whether the scene changes in time."""
        return bool(self.step) and len(self.frames) > 1

    def entities(self) -> list[str]:
        """Every light the scene sets, in a steady order."""
        seen: dict[str, None] = {}
        for frame in self.frames:
            seen.update(dict.fromkeys(frame))
        return list(seen)

    def steps(self) -> list[dict[str, Any]]:
        """What every step sets, light by light."""
        return [
            {
                "step": number,
                "lights": {
                    self.labels.get(entity, entity): paint.as_dict()
                    for entity, paint in frame.items()
                },
            }
            for number, frame in enumerate(self.frames)
        ]

    def report(self) -> dict[str, Any]:
        """Everything `check` says, as plain data."""
        return {
            "ok": self.ok,
            "name": self.name,
            "problems": self.problems,
            "waiting": self.waiting,
            "cannot": self.cannot,
            "notes": self.notes,
            "layers": self.layers,
            "left_alone": self.left_alone,
            "steps": len(self.frames),
            "step_seconds": self.step,
            "moves": self.moves,
            "lights": len(self.entities()),
            "cost": self.cost,
        }

    def table(self) -> str:
        """Every step as a table to read: fixture by fixture."""
        if not self.frames:
            return "No frames: " + "; ".join(self.problems or ["nothing selected"])
        width = max((len(f) for f in self.fixtures.values()), default=8) + 2
        lines = []
        for number, frame in enumerate(self.frames):
            lines.append(f"step {number}")
            by_fixture: dict[str, list[str]] = {}
            for entity, paint in frame.items():
                by_fixture.setdefault(self.fixtures.get(entity, entity), []).append(
                    paint.text()
                )
            for fixture, texts in by_fixture.items():
                same = len(set(texts)) == 1 and len(texts) > 1
                lines.append(
                    f"  {fixture:{width}}"
                    + (f"all {texts[0]}" if same else "  ".join(texts))
                )
        return "\n".join(lines)


# ---- Selecting --------------------------------------------------------------


def _as_list(value: Any) -> list[Any]:
    return value if isinstance(value, list) else [value]


def _anchor(layout: Layout, name: Any, problems: list[str], what: str) -> str | None:
    if isinstance(name, str) and name in layout.anchors:
        return name
    problems.append(f"{what}: no anchor called `{name}` in the layout")
    return None


def _bound(
    layout: Layout, value: Any, axis: int, problems: list[str], what: str
) -> float | None:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    anchor = _anchor(layout, value, problems, what)
    return layout.anchor_point(anchor)[axis] if anchor else None


def _distance(spot: Spot, point: tuple[float, float]) -> float:
    return math.hypot(spot.x - point[0], spot.y - point[1])


def select(
    where: Any, layout: Layout, problems: list[str], what: str = "where"
) -> list[Spot]:
    """The spots a `where` picks, in layout order. All that is given must hold."""
    if where == "all":
        where = {"all": True}
    if not isinstance(where, dict) or not where:
        problems.append(f"{what}: `where` must say which lights (or `all`)")
        return []
    for key in sorted(set(where) - _WHERE_KEYS):
        problems.append(f"{what}: `where` has no `{key}`")
    chosen = list(layout.spots)

    for key, known, attribute in (
        ("floor", layout.floors, "floor"),
        ("room", layout.rooms, "room"),
        ("fixture", layout.fixtures, "fixture"),
        ("role", ROLES, "role"),
        ("mount", MOUNTS, "mount"),
        ("beam", BEAMS, "beam"),
    ):
        if key not in where:
            continue
        names = _as_list(where[key])
        for name in names:
            if name not in known:
                problems.append(
                    f"{what}: no {key} called `{name}`"
                    + (
                        " in the layout"
                        if isinstance(known, dict)
                        else f" (one of {', '.join(known)})"
                    )
                )
        chosen = [s for s in chosen if getattr(s, attribute) in names]

    for key, axis, lower in (
        ("x_min", 0, True),
        ("x_max", 0, False),
        ("y_min", 1, True),
        ("y_max", 1, False),
    ):
        if key in where:
            limit = _bound(layout, where[key], axis, problems, what)
            if limit is not None:
                chosen = [
                    s
                    for s in chosen
                    if (
                        (s.x, s.y)[axis] >= limit
                        if lower
                        else (s.x, s.y)[axis] <= limit
                    )
                ]
    for key in ("above", "below"):
        if key in where:
            height = where[key]
            if not isinstance(height, (int, float)) or isinstance(height, bool):
                problems.append(f"{what}: `{key}` is a height in metres")
                continue
            chosen = [
                s for s in chosen if (s.z > height if key == "above" else s.z < height)
            ]

    if "within" in where:
        near = where["within"] if isinstance(where["within"], dict) else {}
        anchor = _anchor(layout, near.get("of"), problems, what)
        distance = near.get("distance")
        if not isinstance(distance, (int, float)) or distance <= 0:
            problems.append(
                f"{what}: `within` needs `of: ANCHOR` and `distance` in metres"
            )
        elif anchor:
            point = layout.anchor_point(anchor)
            floor = layout.anchor_floor[anchor]
            chosen = [
                s
                for s in chosen
                if s.floor == floor and _distance(s, point) <= distance
            ]
            accuracy = layout.floors[floor].get("accuracy")
            if accuracy and distance < accuracy:
                problems.append(
                    f"{what}: `within` {distance:g} m is finer than this floor's "
                    f"positions can be trusted ({accuracy:g} m)"
                )

    if "nearest" in where:
        near = where["nearest"] if isinstance(where["nearest"], dict) else {}
        anchor = _anchor(layout, near.get("to"), problems, what)
        count = near.get("count", 1)
        if not isinstance(count, int) or isinstance(count, bool) or count < 1:
            problems.append(f"{what}: `nearest` `count` is a whole number, 1 or more")
        elif anchor:
            point = layout.anchor_point(anchor)
            floor = layout.anchor_floor[anchor]
            near_first = sorted(
                (s for s in chosen if s.floor == floor),
                key=lambda s: _distance(s, point),
            )[:count]
            chosen = [s for s in chosen if s in near_first]

    if "except" in where:
        dropped = select(where["except"], layout, problems, what)
        chosen = [s for s in chosen if s not in dropped]
    return chosen


def ordered(
    chosen: list[Spot], order: Any, layout: Layout, problems: list[str], what: str
) -> list[Spot]:
    """The chosen spots in the order a pattern or gradient runs along."""
    if order is None or order == "listed" or not chosen:
        return chosen
    if isinstance(order, str) and order.startswith("from:"):
        order = {"from": order[5:].strip()}
    if order == "height":
        order = "z"
    if order in _AXES:
        axis = order[-1]
        return sorted(
            chosen, key=lambda s: getattr(s, axis), reverse=order.startswith("-")
        )
    if order == "ring":
        cx = sum(s.x for s in chosen) / len(chosen)
        cy = sum(s.y for s in chosen) / len(chosen)
        return sorted(chosen, key=lambda s: math.atan2(s.y - cy, s.x - cx))
    if isinstance(order, dict) and set(order) == {"from"}:
        anchor = _anchor(layout, order["from"], problems, what)
        if not anchor:
            return chosen
        point = layout.anchor_point(anchor)
        return sorted(chosen, key=lambda s: _distance(s, point))
    problems.append(
        f"{what}: no order `{order}` (listed, x, y, z, -x, -y, -z, height, ring, "
        "or from: ANCHOR)"
    )
    return chosen


# ---- Painting ---------------------------------------------------------------


def parse_level(value: Any) -> float | str | None:
    """A level as a percentage, 'lowest', or None if it cannot be read.

    Accepts 40, "40%", "2/255" (the raw brightness) and "lowest" (the lowest
    level that holds on each light).
    """
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value) if 0 < value <= 100 else None
    if not isinstance(value, str):
        return None
    text = value.strip().lower()
    if text == "lowest":
        return "lowest"
    try:
        if text.endswith("/255"):
            raw = float(text[:-4])
            return raw / 255 * 100 if 0 < raw <= 255 else None
        percent = float(text.removesuffix("%"))
    except ValueError:
        return None
    return percent if 0 < percent <= 100 else None


def _brightness(level: float | str, lowest: int) -> int:
    if level == "lowest":
        return lowest
    return max(1, round(float(level) * 255 / 100))


@dataclass(frozen=True)
class _Colour:
    name: str
    off: bool = False
    hs: tuple[float, float] | None = None
    kelvin: int | None = None
    level: float | str = DEFAULT_LEVEL


def _mix(a: _Colour, b: _Colour, t: float) -> _Colour:
    """A colour part of the way from a to b."""
    if t <= 0 or a == b:
        return a
    if t >= 1:
        return b
    if a.off or b.off:
        return a if t < 0.5 else b
    level: float | str
    if isinstance(a.level, str) or isinstance(b.level, str):
        level = a.level if t < 0.5 else b.level
    else:
        level = a.level + (b.level - a.level) * t
    name = f"{a.name}>{b.name}"
    if a.kelvin is not None and b.kelvin is not None:
        return _Colour(name, kelvin=mix_kelvin(a.kelvin, b.kelvin, t), level=level)
    a_hs = a.hs if a.hs is not None else kelvin_to_hs(a.kelvin or 2700)
    b_hs = b.hs if b.hs is not None else kelvin_to_hs(b.kelvin or 2700)
    return _Colour(name, hs=mix_hs(a_hs, b_hs, t), level=level)


def _along(colours: list[_Colour], t: float) -> _Colour:
    """The colour at t (0 to 1) along a gradient's stops."""
    if len(colours) == 1:
        return colours[0]
    scaled = min(max(t, 0.0), 1.0) * (len(colours) - 1)
    index = min(int(scaled), len(colours) - 2)
    return _mix(colours[index], colours[index + 1], scaled - index)


def _fit(
    colour: _Colour,
    spot: Spot,
    caps: Caps | None,
    options: Options,
    cannot: dict[str, None],
) -> Paint:
    """A colour as this light can show it, noting what it cannot do."""
    if colour.off:
        return Paint(0, name="off")
    lowest = spot.min_brightness or options.min_brightness
    brightness = _brightness(colour.level, lowest)
    if brightness < lowest:
        cannot[
            f"{spot.label}: level {brightness} of 255 is below what holds "
            f"({lowest}); it gets {lowest}"
        ] = None
        brightness = lowest
    hs, kelvin = colour.hs, colour.kelvin
    if caps is None:
        return Paint(brightness, hs, kelvin, colour.name)
    if not caps.dim and brightness != 255:
        cannot[f"{spot.label}: cannot dim; it is fully on"] = None
        brightness = 255
    if hs is not None and not caps.colour:
        cannot[
            f"{spot.label}: cannot show colour ({colour.name}); it gets the level only"
        ] = None
        hs = None
    if kelvin is not None:
        if not caps.white and caps.colour:
            hs, kelvin = kelvin_to_hs(kelvin), None
        elif not caps.white:
            kelvin = None
        elif not caps.min_kelvin <= kelvin <= caps.max_kelvin:
            fitted = min(max(kelvin, caps.min_kelvin), caps.max_kelvin)
            cannot[
                f"{spot.label}: cannot show {kelvin} K ({colour.name}); "
                f"it gets {fitted} K"
            ] = None
            kelvin = fitted
    return Paint(brightness, hs, kelvin, colour.name)


@dataclass
class _Plan:
    kind: str
    spots: list[Spot]
    colours: list[_Colour]
    shift: int
    hold: int

    def period(self) -> int:
        if self.kind == "sequence":
            return self.hold * len(self.colours)
        if not self.shift:
            return 1
        size = len(self.colours) if self.kind == "pattern" else len(self.spots)
        return self.hold * (size // math.gcd(size, abs(self.shift)))

    def colour_at(self, place: int, step: int) -> _Colour:
        turn = step // self.hold
        if self.kind == "colour":
            return self.colours[0]
        if self.kind == "sequence":
            return self.colours[turn % len(self.colours)]
        if self.kind == "pattern":
            return self.colours[(place - self.shift * turn) % len(self.colours)]
        count = len(self.spots)
        if count == 1:
            return self.colours[0]
        if self.shift:
            # A moving gradient goes round: the far end meets the start.
            moved = (place - self.shift * turn) % count
            return _along([*self.colours, self.colours[0]], moved / count)
        return _along(self.colours, place / (count - 1))


def _describe_paint(layer: dict[str, Any], kind: str) -> str:
    if kind == "leave":
        return "left alone"
    names = [c if isinstance(c, str) else "a colour" for c in _as_list(layer.get(kind))]
    text = f"{kind} {', '.join(names)}"
    if layer.get("shift"):
        text += f", shifting {layer['shift']}"
    if layer.get("hold", 1) != 1:
        text += f" every {layer['hold']} steps"
    return text


def compile_scene(
    scene: Any,
    layout_doc: dict[str, Any],
    palette: dict[str, dict[str, Any]],
    caps: dict[str, Caps] | None = None,
    options: Options | None = None,
) -> Compiled:
    """Turn a scene into frames, with everything that is wrong or waiting.

    Never touches a light. `caps` says what each light can do; a light that is
    not in it is taken to be able to do anything.
    """
    options = options or Options()
    caps = caps or {}
    problems: list[str] = []
    if not isinstance(scene, dict):
        return Compiled(
            "", None, DEFAULT_FADE, 0, problems=["the scene must be a mapping"]
        )
    try:
        layout = Layout(layout_doc)
    except LayoutError as error:
        return Compiled(
            str(scene.get("name") or ""),
            None,
            DEFAULT_FADE,
            0,
            problems=[f"the layout: {p}" for p in error.problems],
        )

    for key in sorted(set(scene) - _SCENE_KEYS):
        problems.append(f"the scene has no `{key}`")
    if scene.get("version", SCENE_VERSION) != SCENE_VERSION:
        problems.append(f"`version` must be {SCENE_VERSION}")
    name = scene.get("name")
    if not isinstance(name, str) or not name.strip():
        problems.append("the scene needs a `name`")
        name = ""

    def seconds(key: str, default: float | None, least: float) -> float | None:
        value = scene.get(key, default)
        if value is None:
            return None
        if (
            isinstance(value, bool)
            or not isinstance(value, (int, float))
            or value < least
        ):
            problems.append(f"`{key}` is a number of at least {least:g}")
            return default
        return float(value)

    step = seconds("step", None, 0.5)
    fade = seconds("fade", DEFAULT_FADE, 0) or 0.0
    lasts = seconds("lasts", DEFAULT_LASTS, 0) or 0.0

    scene_level = parse_level(scene.get("level", DEFAULT_LEVEL))
    if scene_level is None:
        problems.append("`level` is a percentage (40 or 40%), N/255 or `lowest`")
        scene_level = DEFAULT_LEVEL
    levels: dict[str, float | str] = {}
    raw_levels = scene.get("levels") or {}
    if not isinstance(raw_levels, dict):
        problems.append("`levels` maps colour names to levels")
        raw_levels = {}
    for colour_name, raw in raw_levels.items():
        parsed = parse_level(raw)
        if parsed is None:
            problems.append(f"`levels`: {colour_name}: cannot read the level `{raw}`")
        elif colour_name not in palette:
            problems.append(
                f"`levels`: no colour called `{colour_name}` in the palette"
            )
        else:
            levels[colour_name] = parsed

    def colour(spec: Any, layer_level: float | str | None, what: str) -> _Colour:
        if spec == "off":
            return _Colour("off", off=True)
        if isinstance(spec, str):
            entry = palette.get(spec)
            label = spec
            if entry is None:
                problems.append(f"{what}: no colour called `{spec}` in the palette")
                return _Colour(spec, off=True)
        else:
            entry, label = spec, "custom"
            problem = colour_problem(entry)
            if problem:
                problems.append(f"{what}: a colour {problem}")
                return _Colour(label, off=True)
        level = (
            layer_level if layer_level is not None else levels.get(label, scene_level)
        )
        if "kelvin" in entry:
            return _Colour(label, kelvin=int(entry["kelvin"]), level=level)
        return _Colour(
            label, hs=(float(entry["hs"][0]), float(entry["hs"][1])), level=level
        )

    layers = scene.get("layers")
    if not isinstance(layers, list) or not layers:
        problems.append("the scene has no `layers`")
        layers = []

    plans: list[_Plan | list[Spot]] = []
    layer_reports: list[dict[str, Any]] = []
    waiting: dict[str, None] = {}
    for number, layer in enumerate(layers, 1):
        what = f"layer {number}"
        if not isinstance(layer, dict):
            problems.append(f"{what}: must be a mapping")
            continue
        for key in sorted(set(layer) - _LAYER_KEYS):
            problems.append(f"{what}: has no `{key}`")
        kinds = [k for k in _PAINTS if k in layer]
        if len(kinds) != 1 or (kinds == ["leave"] and layer["leave"] is not True):
            problems.append(
                f"{what}: needs one of colour, pattern, gradient, sequence, "
                "or `leave: true`"
            )
            continue
        kind = kinds[0]
        chosen = select(layer.get("where"), layout, problems, what)
        chosen = ordered(chosen, layer.get("order"), layout, problems, what)
        for spot in chosen:
            if not spot.entity and kind != "leave":
                waiting[f"{spot.label}: no bulb matched to this spot yet"] = None
        matched = [s for s in chosen if s.entity]
        layer_reports.append(
            {
                "layer": number,
                "selects": [s.label for s in matched],
                "paint": _describe_paint(layer, kind),
            }
        )
        if not matched:
            problems.append(f"{what}: selects no lights")
            continue
        if kind == "leave":
            plans.append(matched)
            continue
        hold, shift = layer.get("hold", 1), layer.get("shift", 0)
        whole = lambda v: isinstance(v, int) and not isinstance(v, bool)  # noqa: E731
        if not whole(hold) or hold < 1 or not whole(shift):
            problems.append(
                f"{what}: `hold` and `shift` are whole numbers, hold 1 or more"
            )
            continue
        layer_level = None
        if "level" in layer:
            layer_level = parse_level(layer["level"])
            if layer_level is None:
                problems.append(f"{what}: cannot read the level `{layer['level']}`")
        specs = _as_list(layer[kind])
        if kind == "colour" and len(specs) != 1:
            problems.append(
                f"{what}: `colour` is one colour; use `pattern` for several"
            )
            continue
        if not specs:
            problems.append(f"{what}: `{kind}` needs at least one colour")
            continue
        if shift and kind in ("colour", "sequence"):
            problems.append(
                f"{what}: `shift` moves a pattern or gradient, not a {kind}"
            )
        plan = _Plan(
            kind, matched, [colour(s, layer_level, what) for s in specs], shift, hold
        )
        if plan.period() > 1 and not step:
            problems.append(f"{what}: moves, but the scene has no `step`")
        plans.append(plan)

    period = 1
    for plan in plans:
        if isinstance(plan, _Plan):
            period = math.lcm(period, plan.period())
    if period > options.max_frames:
        problems.append(
            f"the scene takes {period} steps to come round; "
            f"the most is {options.max_frames}"
        )

    compiled = Compiled(
        name=name,
        step=step,
        fade=fade,
        lasts=lasts,
        problems=problems,
        waiting=list(waiting),
        layers=layer_reports,
        labels={s.entity: s.label for s in layout.spots if s.entity},
        fixtures={s.entity: s.fixture for s in layout.spots if s.entity},
    )
    if problems:
        return compiled

    cannot: dict[str, None] = {}
    left: dict[str, None] = {}
    for number in range(period):
        frame: dict[str, Paint] = {}
        for plan in plans:
            if isinstance(plan, list):
                for spot in plan:
                    frame.pop(spot.entity, None)
                    left[spot.label] = None
                continue
            for place, spot in enumerate(plan.spots):
                left.pop(spot.label, None)
                frame[spot.entity] = _fit(
                    plan.colour_at(place, number),
                    spot,
                    caps.get(spot.entity),
                    options,
                    cannot,
                )
        compiled.frames.append({e: frame[e] for e in compiled.labels if e in frame})
    compiled.cannot = list(cannot)
    compiled.left_alone = list(left)
    if not any(compiled.frames):
        compiled.problems.append("the scene sets no lights")
        compiled.frames = []
        return compiled

    switches: dict[str, set[str]] = {}
    for spot in layout.spots:
        if spot.switch and spot.entity:
            switches.setdefault(spot.switch, set()).add(spot.entity)
    touched = set(compiled.entities())
    for switch, members in switches.items():
        if members & touched and members - touched:
            compiled.notes.append(
                f"wall switch {switch}: this scene sets some of its lights and "
                "leaves others; all of them lose power when the switch is off"
            )

    groups = layout.groups()
    compiled.calls = [frame_calls(frame, groups, caps) for frame in compiled.frames]
    _cost(compiled, options)
    return compiled


def frame_calls(
    frame: dict[str, Paint], groups: dict[str, list[str]], caps: dict[str, Caps]
) -> list[Call]:
    """A frame as the fewest commands.

    A fixture whose bulbs all get the same paint is addressed through its
    group; other lights that get the same paint share a command per network.
    Lights going off are sent last.
    """
    remaining = dict(frame)
    merged: dict[tuple[str, Paint], list[str]] = {}

    def network(entity: str) -> str:
        return caps[entity].network if entity in caps else Caps().network

    for group, members in groups.items():
        if all(m in remaining for m in members):
            first = remaining[members[0]]
            if all(remaining[m] == first for m in members):
                merged.setdefault((network(members[0]), first), []).append(group)
                for member in members:
                    del remaining[member]
    for entity, paint in remaining.items():
        merged.setdefault((network(entity), paint), []).append(entity)
    calls = [Call(tuple(e), paint, net) for (net, paint), e in merged.items()]
    calls.sort(key=lambda call: (call.paint.brightness == 0, call.entities))
    return calls


def _cost(compiled: Compiled, options: Options) -> None:
    """How many commands a step costs each network, against what it carries."""
    rate = options.commands_per_second
    heaviest: dict[str, tuple[int, int]] = {}
    for number, calls in enumerate(compiled.calls):
        counts: dict[str, int] = {}
        for call in calls:
            counts[call.network] = counts.get(call.network, 0) + 1
        for network, count in counts.items():
            if count > heaviest.get(network, (0, 0))[0]:
                heaviest[network] = (count, number)
    for network, (count, number) in sorted(heaviest.items()):
        took = count / rate
        fits = not compiled.moves or took <= (compiled.step or 0)
        compiled.cost[network] = {
            "commands": count,
            "seconds": round(took, 2),
            "commands_per_second": rate,
            "fits": fits,
        }
        if not fits:
            compiled.problems.append(
                f"step {number} needs {count} commands on {network}: that takes "
                f"{took:.1f} s at {rate:g} a second, but the step is "
                f"{compiled.step:g} s. Lengthen `step`, or paint fewer lights "
                "differently"
            )
