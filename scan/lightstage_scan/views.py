"""From a mesh to pictures seen from above, at a known scale.

The mesh is put into Lightstage's axes (x to the right, y down the picture,
z up from the floor, all in metres, walls squared to the picture), sampled
into coloured points, and drawn as four pictures: the ceiling, what hangs
just below it, the floor with what stands on it, and the walls.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .glb import Part, ScanError

# Points sampled for each pixel of a picture, on average.
_PER_PIXEL = 4.0
# Triangles handled at a time, to keep memory steady on a big scan.
_BATCH = 200_000
_LEVEL_STEP = 0.02


@dataclass
class Frame:
    """How the mesh's own axes map onto the plan."""

    floor: float  # the floor's height in the mesh's up axis
    ceiling: float  # the ceiling's, likewise
    turn: float  # radians the mesh is turned to square its walls
    x0: float  # the plan's corner, in turned mesh axes
    y0: float
    width: float  # the plan's size in metres
    depth: float

    @property
    def height(self) -> float:
        return self.ceiling - self.floor


@dataclass
class View:
    """One picture from above, with the height of what it shows."""

    colour: np.ndarray  # (h, w, 3) uint8
    height: np.ndarray  # (h, w) float32 metres above the floor; NaN where empty

    @property
    def seen(self) -> np.ndarray:
        return ~np.isnan(self.height)


def _normals(corners: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Each triangle's unit normal and its area."""
    cross = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    length = np.linalg.norm(cross, axis=1)
    return cross / np.maximum(length, 1e-12)[:, None], length / 2


def find_frame(
    parts: list[Part],
    floor: float | None = None,
    ceiling: float | None = None,
    align: bool = True,
) -> Frame:
    """Find the floor, the ceiling and which way the walls run.

    glTF's up axis is y. The floor and ceiling are the two largest level
    surfaces that are far enough apart to be a room.
    """
    corners = np.concatenate([part.corners for part in parts])
    normal, area = _normals(corners)
    middle = corners[:, :, 1].mean(axis=1)
    if floor is None or ceiling is None:
        level = np.abs(normal[:, 1]) > 0.8
        if not level.any():
            raise ScanError("the scan has no level surfaces: is it a room?")
        low = middle[level].min()
        bins = np.floor((middle[level] - low) / _LEVEL_STEP).astype(int)
        amount = np.bincount(bins, weights=area[level])
        # A surface is a few bins thick in a real scan: count its neighbours.
        thick = np.convolve(amount, np.ones(5), mode="same")
        first = int(thick.argmax())
        apart = np.abs(np.arange(len(thick)) - first) * _LEVEL_STEP >= 1.8
        if not apart.any() or thick[apart].max() < 0.15 * thick[first]:
            raise ScanError(
                "could not tell the floor from the ceiling. Give their heights "
                "in the scan's own up axis with --floor and --ceiling."
            )
        second = int(np.flatnonzero(apart)[thick[apart].argmax()])
        heights = []
        for peak in (first, second):
            near = np.abs(bins - peak) <= 2
            heights.append(np.average(middle[level][near], weights=area[level][near]))
        floor = min(heights) if floor is None else floor
        ceiling = max(heights) if ceiling is None else ceiling
    if ceiling - floor < 1.5:
        raise ScanError(
            f"the ceiling would be {ceiling - floor:.2f} m above the floor; "
            "give --floor and --ceiling"
        )
    turn = 0.0
    upright = np.abs(normal[:, 1]) < 0.2
    if align and upright.any():
        # Walls face one of four ways. Four times the angle makes all four
        # agree, so their average is the way the walls run.
        angle = np.arctan2(normal[upright, 2], normal[upright, 0])
        swing = np.sum(area[upright] * np.exp(4j * angle))
        if abs(swing) > 0.2 * area[upright].sum():
            turn = -float(np.angle(swing)) / 4
    flat = _turned(corners.reshape(-1, 3), turn)
    x0, y0 = np.floor(flat.min(axis=0) * 100) / 100
    x1, y1 = np.ceil(flat.max(axis=0) * 100) / 100
    return Frame(
        float(floor),
        float(ceiling),
        turn,
        float(x0),
        float(y0),
        float(x1 - x0),
        float(y1 - y0),
    )


def _turned(points: np.ndarray, turn: float) -> np.ndarray:
    """Mesh points as plan x and y, before the plan's corner is taken off.

    Seen from above with the mesh's y axis up, x runs right and z runs down
    the picture, so the plan is not mirrored.
    """
    cos, sin = np.cos(turn), np.sin(turn)
    x, z = points[:, 0], points[:, 2]
    return np.stack([x * cos - z * sin, x * sin + z * cos], axis=1)


class _Canvas:
    """A picture being filled in: the highest or lowest point wins a pixel."""

    def __init__(self, shape: tuple[int, int], highest: bool) -> None:
        self.highest = highest
        self.key = np.full(shape, -np.inf, np.float32)
        self.colour = np.zeros((*shape, 3), np.uint8)

    def add(
        self, row: np.ndarray, col: np.ndarray, z: np.ndarray, rgb: np.ndarray
    ) -> None:
        key = z if self.highest else -z
        better = key > self.key[row, col]
        row, col, key, rgb = row[better], col[better], key[better], rgb[better]
        # Written in rising order, so the best point for a pixel is last.
        order = np.argsort(key, kind="stable")
        self.key[row[order], col[order]] = key[order]
        self.colour[row[order], col[order]] = rgb[order]

    def view(self) -> View:
        height = np.where(np.isinf(self.key), np.nan, self.key)
        return View(self.colour, height if self.highest else -height)


def _filled(view: View) -> View:
    """Fill single empty pixels from their neighbours.

    Points are sampled at random, so a few pixels of a solid surface get
    none. A pixel with most of its neighbours seen takes their average.
    """
    seen = view.seen
    colour = view.colour.astype(np.float32)
    height = np.nan_to_num(view.height)
    count = np.zeros(seen.shape, np.float32)
    total = np.zeros_like(colour)
    high = np.zeros(seen.shape, np.float32)
    padded_seen = np.pad(seen, 1)
    padded_colour = np.pad(colour * seen[..., None], ((1, 1), (1, 1), (0, 0)))
    padded_height = np.pad(height * seen, 1)
    rows, cols = seen.shape
    for dy in range(3):
        for dx in range(3):
            if dy == 1 and dx == 1:
                continue
            count += padded_seen[dy : dy + rows, dx : dx + cols]
            total += padded_colour[dy : dy + rows, dx : dx + cols]
            high += padded_height[dy : dy + rows, dx : dx + cols]
    fill = ~seen & (count >= 5)
    out_colour = view.colour.copy()
    out_height = view.height.copy()
    out_colour[fill] = (total[fill] / count[fill][:, None]).astype(np.uint8)
    out_height[fill] = high[fill] / count[fill]
    return View(out_colour, out_height)


def render(
    parts: list[Part], frame: Frame, scale: float = 0.01, seed: int = 0
) -> dict[str, View]:
    """The four pictures, `scale` metres to a pixel.

    - `ceiling`: the ceiling and what is set into it, seen from below.
    - `below-ceiling`: what hangs in the 80 cm under it, seen from below.
    - `floor`: the floor and what stands on it up to 1.2 m, seen from above.
    - `walls`: upright surfaces, darker where there is more of them.
    """
    shape = (
        int(np.ceil(frame.depth / scale)) + 1,
        int(np.ceil(frame.width / scale)) + 1,
    )
    if shape[0] * shape[1] > 400_000_000:
        raise ScanError(
            f"the plan would be {shape[1]} by {shape[0]} pixels. Use a larger --scale."
        )
    top = frame.height
    canvases = {
        "ceiling": (_Canvas(shape, highest=False), top - 0.10, top + 0.25),
        "below-ceiling": (_Canvas(shape, highest=False), top - 0.80, top - 0.10),
        "floor": (_Canvas(shape, highest=True), -0.10, 1.20),
    }
    wall_amount = np.zeros(shape, np.float32)
    wall_top = np.full(shape, np.nan, np.float32)
    rng = np.random.default_rng(seed)
    density = _PER_PIXEL / (scale * scale)
    for part in parts:
        for start in range(0, len(part.corners), _BATCH):
            chosen = slice(start, start + _BATCH)
            corners = part.corners[chosen].astype(np.float64)
            normal, area = _normals(corners)
            # Each triangle gets points in step with its area; the part left
            # over is settled by chance, so small triangles are not lost.
            wanted = area * density
            count = np.floor(wanted).astype(np.int64)
            count += rng.random(len(count)) < (wanted - count)
            owner = np.repeat(np.arange(len(count)), count)
            if not len(owner):
                continue
            a = rng.random(len(owner))
            b = rng.random(len(owner))
            over = a + b > 1
            a[over], b[over] = 1 - a[over], 1 - b[over]
            weights = np.stack([1 - a - b, a, b], axis=1)
            points = np.einsum("nk,nkd->nd", weights, corners[owner])
            rgb = _colours(part, chosen, owner, weights)
            plan = _turned(points, frame.turn)
            col = np.floor((plan[:, 0] - frame.x0) / scale).astype(np.int64)
            row = np.floor((plan[:, 1] - frame.y0) / scale).astype(np.int64)
            z = (points[:, 1] - frame.floor).astype(np.float32)
            inside = (row >= 0) & (row < shape[0]) & (col >= 0) & (col < shape[1])
            for canvas, low, high in canvases.values():
                band = inside & (z >= low) & (z <= high)
                canvas.add(row[band], col[band], z[band], rgb[band])
            upright = np.abs(normal[owner, 1]) < 0.3
            band = inside & upright & (z >= 0.3) & (z <= top - 0.1)
            np.add.at(wall_amount, (row[band], col[band]), 1)
            np.fmax.at(wall_top, (row[band], col[band]), z[band])
    views = {name: _filled(canvas.view()) for name, (canvas, _, _) in canvases.items()}
    # A wall is a line of many points one above another; a chair leg is few.
    full = _PER_PIXEL * (top - 0.4) / scale
    shade = np.clip(wall_amount / max(full * 0.25, 1), 0, 1)
    grey = (255 - shade * 255).astype(np.uint8)
    views["walls"] = View(np.repeat(grey[..., None], 3, axis=2), wall_top)
    return views


def _colours(
    part: Part, chosen: slice, owner: np.ndarray, weights: np.ndarray
) -> np.ndarray:
    """The colour of each sampled point, 0 to 255."""
    if part.texture is not None and part.uv is not None:
        uv = np.einsum("nk,nkd->nd", weights, part.uv[chosen][owner])
        tall, wide = part.texture.shape[:2]
        # Textures repeat; glTF's v runs down from the top of the picture.
        x = np.floor((uv[:, 0] % 1.0) * wide).astype(np.int64).clip(0, wide - 1)
        y = np.floor((uv[:, 1] % 1.0) * tall).astype(np.int64).clip(0, tall - 1)
        colour = part.texture[y, x].astype(np.float32) / 255
    elif part.colours is not None:
        colour = np.einsum("nk,nkd->nd", weights, part.colours[chosen][owner])
    else:
        colour = np.ones((len(owner), 3), np.float32)
    colour = colour * part.tint + part.glow
    return (np.clip(colour, 0, 1) * 255).astype(np.uint8)
