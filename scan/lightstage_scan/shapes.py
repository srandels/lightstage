"""Shapes found in the pictures: where lights may be, and the floor's outline.

Both are proposals. A bright patch on a ceiling is a light, or a skylight,
or glare, and only a person who knows the room can say which.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass

import numpy as np

from .views import View

_AROUND = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]


@dataclass
class Patch:
    """A bright patch on the ceiling."""

    x: float  # its middle on the plan, in metres
    y: float
    across: float  # the width of a disc of the same area, in metres
    light: bool  # whether it looks like a light
    why: str  # if not, why it was set aside
    label: str = ""


def _groups(mask: np.ndarray) -> list[np.ndarray]:
    """Groups of touching true pixels, as arrays of (row, col)."""
    todo = {(int(r), int(c)) for r, c in np.argwhere(mask)}
    groups = []
    while todo:
        first = todo.pop()
        queue = deque([first])
        group = [first]
        while queue:
            row, col = queue.popleft()
            for dy, dx in _AROUND:
                near = (row + dy, col + dx)
                if near in todo:
                    todo.remove(near)
                    queue.append(near)
                    group.append(near)
        groups.append(np.array(group))
    return groups


# How much less bright than its heart a light's glow may be.
GLOW = 20


def find_lights(ceiling: View, scale: float, bright: int = 245) -> list[Patch]:
    """Bright patches on the ceiling picture, sorted into lights and the rest.

    With the lights on during the scan, a recessed light is a small, round,
    near-white patch. A patch that is large or long is set aside and still
    reported, because the person may know better.

    A patch is found by its near-white heart and judged by the glow around
    it, a little less bright. A real scan taught this: a light caught at an
    angle can have a heart of a few specks, too small to have a shape, while
    its glow is as round as any other light's.
    """
    white = ceiling.seen & (ceiling.colour.min(axis=2) >= bright)
    if white.sum() > 0.2 * max(ceiling.seen.sum(), 1):
        # A washed-out ceiling: everything is bright, so nothing stands out.
        return []
    glow = ceiling.seen & (ceiling.colour.min(axis=2) >= bright - GLOW)
    patches = []
    for group in _groups(glow):
        rows, cols = group[:, 0], group[:, 1]
        heart = int(white[rows, cols].sum()) * scale * scale
        if 2 * float(np.sqrt(heart / np.pi)) < 0.03:
            continue  # no heart, or a speck
        area = len(group) * scale * scale
        across = 2 * float(np.sqrt(area / np.pi))
        tall = (rows.max() - rows.min() + 1) * scale
        wide = (cols.max() - cols.min() + 1) * scale
        long = max(tall, wide) / min(tall, wide)
        full = area / (tall * wide)
        why = ""
        if long > 1.7:
            why = "long: a strip, a tube or glare?"
        elif across > 0.45:
            why = "large: a hanging light from above, a skylight or glare?"
        elif full < 0.5:
            why = "ragged: glare?"
        patches.append(
            Patch(
                x=round(float(cols.mean() + 0.5) * scale, 2),
                y=round(float(rows.mean() + 0.5) * scale, 2),
                across=round(across, 2),
                light=not why,
                why=why,
            )
        )
    # Read like a page: rows from the top, each from the left.
    patches.sort(key=lambda p: (round(p.y / 0.5), p.x))
    lights = others = 0
    for patch in patches:
        if patch.light:
            lights += 1
            patch.label = f"L{lights}"
        else:
            others += 1
            patch.label = f"X{others}"
    return patches


def washed_out(ceiling: View, bright: int = 245) -> bool:
    """Whether so much of the ceiling is near-white that lights cannot show."""
    white = ceiling.seen & (ceiling.colour.min(axis=2) >= bright)
    return bool(white.sum() > 0.2 * max(ceiling.seen.sum(), 1))


# ---- The outline of the floor ------------------------------------------------


# How far the outline may stray from the scanned edge, in metres. A real
# scan's walls wobble by a few centimetres, and every wobble was a corner.
SLACK = 0.10


def find_outline(ceiling: View, scale: float, cell: float = 0.04) -> list[list[float]]:
    """The outline of the scanned space: corners in order, in metres.

    Taken from the ceiling, which a scan sees whole, where furniture hides the
    floor. Rooms are any shape, so this follows the real edge: an L stays an
    L and a slanted wall stays slanted. It is one outline for the whole scan;
    a person divides it into rooms.
    """
    step = max(1, round(cell / scale))
    seen = ceiling.seen
    rows = seen.shape[0] // step * step
    cols = seen.shape[1] // step * step
    if not rows or not cols:
        return []
    blocks = seen[:rows, :cols].reshape(rows // step, step, cols // step, step)
    cells = blocks.mean(axis=(1, 3)) >= 0.5
    cells = _closed(cells, 2)
    groups = _groups(cells)
    if not groups:
        return []
    biggest = max(groups, key=len)
    solid = np.zeros(cells.shape, bool)
    solid[biggest[:, 0], biggest[:, 1]] = True
    loop = _edge(solid)
    size = step * scale
    points = [[col * size, row * size] for row, col in loop]
    points = _simplified(points, max(1.5 * size, SLACK))
    return [[round(x, 2), round(y, 2)] for x, y in points]


def _closed(mask: np.ndarray, reach: int) -> np.ndarray:
    """Close gaps up to `reach` cells wide: grow, then shrink back."""
    return ~_grown(~_grown(mask, reach), reach)


def _grown(mask: np.ndarray, reach: int) -> np.ndarray:
    padded = np.pad(mask, reach)
    out = np.zeros_like(mask)
    rows, cols = mask.shape
    for dy in range(2 * reach + 1):
        for dx in range(2 * reach + 1):
            out |= padded[dy : dy + rows, dx : dx + cols]
    return out


def _edge(solid: np.ndarray) -> list[tuple[int, int]]:
    """The outer edge of a solid group of cells, as grid corners in order."""
    padded = np.pad(solid, 1)
    follows: dict[tuple[int, int], list[tuple[int, int]]] = {}

    def add(start: tuple[int, int], end: tuple[int, int]) -> None:
        follows.setdefault(start, []).append(end)

    # Walk round each cell with the inside on the right hand.
    for row, col in np.argwhere(solid):
        r, c = int(row), int(col)
        if not padded[r, c + 1]:  # nothing above
            add((r, c), (r, c + 1))
        if not padded[r + 1, c + 2]:  # nothing to the right
            add((r, c + 1), (r + 1, c + 1))
        if not padded[r + 2, c + 1]:  # nothing below
            add((r + 1, c + 1), (r + 1, c))
        if not padded[r + 1, c]:  # nothing to the left
            add((r + 1, c), (r, c))
    loops = []
    while follows:
        start = next(iter(follows))
        loop = [start]
        here = start
        while True:
            ends = follows[here]
            following = ends.pop()
            if not ends:
                del follows[here]
            if following == start:
                break
            loop.append(following)
            here = following
        loops.append(loop)
    # The outer edge is the longest way round; the others are holes.
    return max(loops, key=len)


def _simplified(points: list[list[float]], slack: float) -> list[list[float]]:
    """Fewer corners, none of them moved, the edge kept within `slack`."""
    if len(points) < 4:
        return points
    array = np.array(points)
    # Cut the loop at its two farthest-apart corners and simplify each half.
    first = int(np.argmax(np.linalg.norm(array - array[0], axis=1)))
    second = int(np.argmax(np.linalg.norm(array - array[first], axis=1)))
    low, high = sorted((first, second))
    halves = (array[low : high + 1], np.concatenate([array[high:], array[: low + 1]]))
    kept: list[list[float]] = []
    for half in halves:
        kept.extend(_line(half, slack)[:-1].tolist())
    return kept


def _line(points: np.ndarray, slack: float) -> np.ndarray:
    """Ramer-Douglas-Peucker on an open line."""
    keep = np.zeros(len(points), bool)
    keep[[0, -1]] = True
    todo = [(0, len(points) - 1)]
    while todo:
        first, last = todo.pop()
        if last - first < 2:
            continue
        start, end = points[first], points[last]
        along = end - start
        length = np.linalg.norm(along)
        between = points[first + 1 : last] - start
        if length == 0:
            away = np.linalg.norm(between, axis=1)
        else:
            away = np.abs(along[0] * between[:, 1] - along[1] * between[:, 0]) / length
        worst = int(away.argmax())
        if away[worst] > slack:
            middle = first + 1 + worst
            keep[middle] = True
            todo += [(first, middle), (middle, last)]
    return points[keep]
