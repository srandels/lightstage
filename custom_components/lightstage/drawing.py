"""Draw a layout with a label on every spot.

Pure Python: no Home Assistant imports. The drawing is what a person looks
at and answers against while a home is being set up ("K3 is not a light",
"there is one more between L1 and L2"), so every spot carries its label, a
spot with no bulb yet is hollow, and an estimated position is dashed.
"""

from __future__ import annotations

from html import escape
from typing import Any

from .layout import Layout
from .palette import hs_to_rgb, kelvin_to_hs

_SCALE = 90  # pixels a metre
_MARGIN = 0.8  # metres around each floor
_GAP = 1.0  # metres between floors


def draw_layout(
    layout_doc: dict[str, Any],
    paints: dict[str, dict[str, Any]] | None = None,
    title: str | None = None,
) -> str:
    """The layout as an SVG document, floors side by side.

    `paints` maps entities to paints (`brightness`, `hs` or `kelvin`), to show
    one frame of a scene on the plan.
    """
    layout = Layout(layout_doc)
    paints = paints or {}
    parts: list[str] = []
    offset = 0.0
    height = 2.0
    for floor_id, floor in layout.floors.items():
        spots = [s for s in layout.spots if s.floor == floor_id]
        xs = [p[0] for r in floor.get("rooms") or [] for p in r.get("outline") or []]
        ys = [p[1] for r in floor.get("rooms") or [] for p in r.get("outline") or []]
        xs += [s.x for s in spots] + [a["at"][0] for a in floor.get("anchors") or []]
        ys += [s.y for s in spots] + [a["at"][1] for a in floor.get("anchors") or []]
        if not xs:
            continue
        x0, y0 = min(xs) - _MARGIN, min(ys) - _MARGIN
        width = max(xs) - min(xs) + 2 * _MARGIN
        height = max(height, max(ys) - min(ys) + 2 * _MARGIN + 0.5)

        def at(x: float, y: float, x0=x0, y0=y0, offset=offset) -> tuple[float, float]:
            return (
                round((x - x0 + offset) * _SCALE, 1),
                round((y - y0 + 0.5) * _SCALE, 1),
            )

        tx, ty = at(x0 + _MARGIN, y0 + _MARGIN - 0.25)
        parts.append(
            f'<text x="{tx}" y="{ty - 22}" class="floor">'
            f"Floor {escape(floor_id)}</text>"
        )
        for room in floor.get("rooms") or []:
            outline = room.get("outline")
            if not outline:
                continue
            points = " ".join("{},{}".format(*at(*p)) for p in outline)
            parts.append(f'<polygon points="{points}" class="room"/>')
            cx = sum(p[0] for p in outline) / len(outline)
            cy = min(p[1] for p in outline) + 0.3
            px, py = at(cx, cy)
            parts.append(
                f'<text x="{px}" y="{py}" class="roomname">{escape(room["id"])}</text>'
            )
        for anchor in floor.get("anchors") or []:
            px, py = at(anchor["at"][0], anchor["at"][1])
            parts.append(
                f'<path d="M{px - 5},{py}h10M{px},{py - 5}v10" class="anchor"/>'
                f'<text x="{px + 8}" y="{py + 4}" class="anchorname">'
                f"{escape(anchor['id'])}</text>"
            )
        for fixture in floor.get("fixtures") or []:
            if fixture.get("shape") == "path":
                points = " ".join(
                    "{},{}".format(*at(p[0], p[1])) for p in fixture["path"]
                )
                parts.append(f'<polyline points="{points}" class="strip"/>')
        for spot in spots:
            px, py = at(spot.x, spot.y)
            classes = ["spot"]
            if not spot.entity:
                classes.append("waiting")
            if spot.estimated:
                classes.append("estimated")
            # The fill is written on each spot, not left to the style sheet:
            # simple SVG viewers do not all follow class rules.
            paint = paints.get(spot.entity or "")
            if paint is not None:
                fill = paint_fill(paint)
            elif not spot.entity:
                fill = "#ffffff"
            elif paints:
                fill = "#e4e4e0"  # the frame does not set this light
                classes.append("unpainted")
            else:
                fill = "#ffd84d"
            ink = "#ffffff" if fill == "#222" else "#111111"
            parts.append(
                f'<circle cx="{px}" cy="{py}" r="10" '
                f'class="{" ".join(classes)}" fill="{fill}">'
                f"<title>{escape(spot.label)}</title></circle>"
            )
            # Lights in one fixture sit close together, so each carries only
            # the end of its label (the 3 of chandelier/3) and the fixture is
            # named once below. A label someone chose is written out in full.
            fixture = layout.fixtures[spot.fixture]
            short = spot.label.removeprefix(f"{spot.fixture}/")
            if short != spot.label and len(short) <= 3:
                parts.append(
                    f'<text x="{px}" y="{py + 4}" class="number" fill="{ink}">'
                    f"{escape(short)}</text>"
                )
            elif spot.label != spot.fixture or len(fixture.get("lights") or [0]) > 1:
                parts.append(
                    f'<text x="{px}" y="{py + 24}" class="label">'
                    f"{escape(spot.label)}</text>"
                )
        for fixture_id in dict.fromkeys(s.fixture for s in spots):
            mine = [s for s in spots if s.fixture == fixture_id]
            px, py = at(sum(s.x for s in mine) / len(mine), max(s.y for s in mine))
            parts.append(
                f'<text x="{px}" y="{py + 26}" class="label">'
                f"{escape(fixture_id)}</text>"
            )
        offset += width + _GAP

    total_w = round(max(offset - _GAP, 2.0) * _SCALE)
    total_h = round(height * _SCALE)
    heading = f"<title>{escape(title)}</title>" if title else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w} {total_h}" '
        f'width="{total_w}" height="{total_h}" font-family="system-ui, sans-serif">'
        f"{heading}<style>"
        ".room{fill:#f7f7f4;stroke:#555;stroke-width:2}"
        ".roomname{font-size:13px;fill:#777;text-anchor:middle}"
        ".floor{font-size:15px;font-weight:600;fill:#333}"
        ".anchor{stroke:#888;stroke-width:1.5}"
        ".anchorname{font-size:11px;fill:#888;font-style:italic}"
        ".strip{fill:none;stroke:#c9a400;stroke-width:5;stroke-linecap:round}"
        ".spot{stroke:#333;stroke-width:1.5}"
        ".spot.estimated{stroke-dasharray:3 2}"
        ".label{font-size:11px;fill:#111;text-anchor:middle}"
        ".number{font-size:11px;font-weight:600;text-anchor:middle}"
        "</style>"
        f'<rect width="{total_w}" height="{total_h}" fill="#fff"/>'
        + "".join(parts)
        + "</svg>"
    )


def paint_fill(paint: dict[str, Any]) -> str:
    """A paint as a colour to draw with. Off is dark."""
    if not paint.get("brightness"):
        return "#222"
    if paint.get("hs") is not None:
        hs = (paint["hs"][0], paint["hs"][1])
    elif paint.get("kelvin") is not None:
        hs = kelvin_to_hs(paint["kelvin"])
    else:
        hs = (0.0, 0.0)
    return "#{:02x}{:02x}{:02x}".format(*hs_to_rgb(hs))
