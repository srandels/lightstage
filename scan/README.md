# lightstage_scan

Turns a 3D scan of a home into a draft Lightstage layout. It runs on a
computer, not inside Home Assistant, and talks to no network. It writes
pictures for you to check and one `layout.yaml`, the same layout document
every other route writes.

**Early.** It is tested on made-up rooms built in the tests and has read
one real scan of a whole storey, which changed how it judges lights. You
may still need to adjust `--bright`; tell us what your scan does.

## A textured mesh (`.glb`)

Scan with the lights on, so that recessed lights show as bright discs on the
ceiling. Export a `.glb` without mesh compression; Polycam can export one.

```bash
pip install -r scan/requirements.txt
cd scan
python -m lightstage_scan mesh ~/scans/ground.glb --out ~/scans/ground
```

It finds the floor and the ceiling, turns the scan so the walls run square to
the picture, and writes, at one centimetre to a pixel:

| File | What it is |
|---|---|
| `labelled.png` | The ceiling with a label on every bright patch: `L1`, `L2` for what looks like a light, `X1` for what was set aside as too large or too long to be one. Look at this first |
| `crops/` | A close look at each patch |
| `layout.yaml` | The draft: one room with the outline of the scanned space, whatever its shape, and a spot with no bulb for each proposed light |
| `ceiling.png`, `below-ceiling.png`, `floor.png`, `walls.png` | The ceiling from below, what hangs in the 80 cm under it, the floor and what stands on it, and the walls |
| `*-height.png` | For each picture, the height of what it shows: 16-bit, millimetres above the floor plus one, 0 where nothing was scanned |

Then:

1. Check every label against the room. A bright patch can be a light, a
   skylight or glare, and only you know. Remove what is not a light.
2. In the Lightstage panel, choose Edit layout, then Bring in a layout file,
   and pick `layout.yaml`. Its floor joins the floors already there. (The
   `set_layout` action with `keep_other_floors` does the same.)
3. In the Lightstage panel, add `walls.png` as the floor's plan image. At the
   default scale it is already the right size and in the right place. Divide
   the space into rooms over it, and add what the scan cannot see: hanging
   and standing lights are too thin to scan, and their heights come from a
   tape measure.
4. Match bulbs to spots in the panel.

## An Apple RoomPlan export (JSON)

RoomPlan is the room scanner in iPhones and iPads with LiDAR. Apps that use
it can save the result as JSON, a `CapturedRoom` or a `CapturedStructure`.

```bash
python -m lightstage_scan roomplan ~/scans/Room.json --out ~/scans/room
```

It writes `layout.yaml` with each room's real outline, whatever its shape,
its ceiling height, and an anchor for each door, window and piece of
furniture RoomPlan found (`sofa`, `table`, `television`, `door_2`). Rooms
are named from RoomPlan's own labels (`living_room`, `kitchen`) and squared
to the plan. RoomPlan knows nothing about lights, so the layout has none:
bring the file into the panel and add them there.

The shape of the JSON was taken from real exports of iOS 17 and later
(version 2), and the importer was run on several. A structure of more than
one room was seen only once, and the older version 1 never: tell us if
yours does not read.

## What it does not do

- More than one storey in a scan. Scan and process each floor on its own, and
  give each a `--floor-id`.
- From a mesh: divide the space into rooms, or find furniture. The walls and floor
  pictures are there for you to do that over.
- Read compressed meshes (Draco, meshopt). It says so and stops.

If it cannot tell the floor from the ceiling, give their heights in the
scan's own up axis with `--floor` and `--ceiling`.

## Privacy

A scan and everything made from it describe a home. Keep them out of any
repository, this one included.
