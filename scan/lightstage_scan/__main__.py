"""`python -m lightstage_scan mesh scan.glb --out folder`"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from .draft import draft_layout, layout_text, save_crops, save_labelled, save_view
from .glb import ScanError, read_glb
from .roomplan import read_roomplan, roomplan_layout
from .shapes import find_lights, find_outline, washed_out
from .views import find_frame, render


def mesh(args: argparse.Namespace) -> str:
    """Process a textured mesh. Returns what to tell the person."""
    parts = read_glb(args.scan)
    frame = find_frame(parts, args.floor, args.ceiling, align=not args.no_align)
    views = render(parts, frame, args.scale)
    ceiling = views["ceiling"]
    patches = find_lights(ceiling, args.scale, args.bright)
    outline = find_outline(ceiling, args.scale)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for name, view in views.items():
        save_view(view, out, name)
    save_labelled(ceiling, outline, patches, args.scale, out / "labelled.png")
    save_crops(ceiling, patches, args.scale, out / "crops")
    doc = draft_layout(frame, outline, patches, args.floor_id)
    (out / "layout.yaml").write_text(layout_text(doc))

    lights = [p for p in patches if p.light]
    others = [p for p in patches if not p.light]
    triangles = sum(len(part.corners) for part in parts)
    lines = [
        f"Read {triangles} triangles. The ceiling is {frame.height:.2f} m above the "
        f"floor; the plan is {frame.width:.2f} by {frame.depth:.2f} m.",
        f"Proposed {len(lights)} lights (L1 to L{len(lights)})."
        if lights
        else "Proposed no lights.",
    ]
    if washed_out(ceiling, args.bright):
        lines.append(
            "The ceiling is so bright in this scan that lights do not stand out. "
            "Try a higher --bright (up to 255), or add the lights by hand."
        )
    if others:
        lines.append(
            f"Set aside {len(others)} bright patches that do not look like lights:"
        )
        lines += [
            f"  {p.label} at ({p.x}, {p.y}), {p.across} m across: {p.why}"
            for p in others
        ]
    if len(outline) < 3:
        lines.append(
            "Could not trace the outline of the space: draw the rooms by hand."
        )
    else:
        lines.append(f"The outline of the space has {len(outline)} corners.")
    if abs(args.scale - 0.01) < 1e-9:
        placed = "It is already the right size and in the right place."
    else:
        placed = (
            f"Set its scale first: {round(1 / args.scale)} pixels of it are one metre."
        )
    lines += [
        "",
        f"Written to {out}:",
        "  labelled.png   look at this first: every patch has a label",
        "  crops/         a close look at each patch",
        "  layout.yaml    the draft layout: one room, the proposed lights, no bulbs",
        "  ceiling.png, below-ceiling.png, floor.png, walls.png,\n"
        "                 and a -height.png for each",
        "",
        "Next:",
        "  1. Check each label against the room. Remove from layout.yaml what is not",
        "     a light. Hanging and standing lights are too thin to scan: add them",
        "     later.",
        "  2. In the Lightstage panel: Edit layout, Bring in a layout file.",
        "  3. In the Lightstage panel, add walls.png as the floor's plan image, then",
        "     divide the space into rooms over it. " + placed,
        "",
        "These files describe a home. Keep them private.",
    ]
    return "\n".join(lines)


_ROOMPLAN_HEADER = """\
# A draft layout from an Apple RoomPlan scan, made by lightstage_scan.
#
# It has the rooms, their heights, and an anchor for each door, window and
# piece of furniture RoomPlan found. RoomPlan knows nothing about lights:
# add them in the Lightstage panel. Rename the rooms and anchors as you like.
#
# This file describes a home. Keep it private.
"""


def roomplan(args: argparse.Namespace) -> str:
    """Process a RoomPlan export. Returns what to tell the person."""
    import yaml

    rooms = read_roomplan(args.scan)
    doc, notes = roomplan_layout(rooms, args.floor_id, align=not args.no_align)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    text = yaml.safe_dump(doc, sort_keys=False, default_flow_style=None)
    (out / "layout.yaml").write_text(_ROOMPLAN_HEADER + text)
    lines = []
    for floor in doc["floors"]:
        for room in floor["rooms"]:
            height = f", ceiling {room['height']} m" if "height" in room else ""
            corners = len(room["outline"])
            lines.append(
                f"{room['id']} on floor {floor['id']}: {corners} corners{height}"
            )
        anchors = [anchor["id"] for anchor in floor.get("anchors") or []]
        if anchors:
            lines.append(f"Anchors on floor {floor['id']}: {', '.join(anchors)}")
    lines += notes
    lines += [
        "",
        f"Written to {out / 'layout.yaml'}.",
        "It has no lights: RoomPlan does not see them.",
        "Next, in the Lightstage panel: Edit layout, Bring in a layout file, then add",
        "the lights.",
        "",
        "This file describes a home. Keep it private.",
    ]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="lightstage_scan",
        description="Turn a 3D scan of a home into a draft Lightstage layout.",
    )
    kinds = parser.add_subparsers(dest="kind", required=True)
    one = kinds.add_parser(
        "mesh",
        help="a textured mesh (.glb), such as a Polycam export; scan with lights on",
    )
    one.add_argument("scan", help="the .glb file")
    one.add_argument("--out", default="scan-out", help="folder to write to")
    one.add_argument(
        "--scale", type=float, default=0.01, help="metres to a pixel (0.01)"
    )
    one.add_argument(
        "--bright",
        type=int,
        default=245,
        help="how near white a light is, 0 to 255 (245)",
    )
    one.add_argument(
        "--floor", type=float, help="the floor's height in the scan's up axis"
    )
    one.add_argument("--ceiling", type=float, help="the ceiling's height, likewise")
    one.add_argument(
        "--floor-id", default="ground", help="the floor's ID in the layout (ground)"
    )
    one.add_argument(
        "--no-align",
        action="store_true",
        help="do not turn the scan to square its walls",
    )
    one.set_defaults(run=mesh)
    two = kinds.add_parser(
        "roomplan",
        help="an Apple RoomPlan export as JSON (a CapturedRoom or CapturedStructure)",
    )
    two.add_argument("scan", help="the .json file")
    two.add_argument("--out", default="scan-out", help="folder to write to")
    two.add_argument("--floor-id", default="ground", help="the floor's ID (ground)")
    two.add_argument("--no-align", action="store_true", help="do not turn the scan")
    two.set_defaults(run=roomplan)
    args = parser.parse_args(argv)
    try:
        print(args.run(args))
    except ScanError as error:
        print(f"lightstage_scan: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
