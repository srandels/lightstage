# Lightstage design

Status: proposal. Nothing here is built yet. Comments on the pull request or
in issues are welcome.

## What it is

Lightstage is a Home Assistant integration that keeps a map of a home's
lights and uses it to design and run light scenes by place.

Home Assistant knows which room a light is in. It does not know that one bulb
is over the sofa, that six form a ring, or that a lamp is for reading. So
scenes today are made by picking colours bulb by bulb, and tools that spread
colours across a room do it at random or along a hand-ordered list.

With a map, a scene can say what a person would say: warm over the sofa, cool
by the window, a slow colour that travels around the chandelier, task lights
left alone. The same description works after a bulb is replaced, and it can
be written by a person, by an AI agent, or by both together in the room.

## Goals

1. **Any light.** Everything Home Assistant exposes as a `light` works, from
   any brand or protocol, mixed in one scene. Faster vendor paths are
   optional extras, never requirements.
2. **A layout you can get by any route.** Draw it, type it, import it from a
   3D scan or from a floor plan you already made, or have an agent build it.
   Every route ends in the same file, and every route can be corrected by
   hand afterwards.
3. **Lights with character.** Each light records what kind of light it gives
   (task, general, ambient, accent, decorative) and how it is mounted, so a
   scene can treat a reading lamp differently from a cove strip.
4. **Scenes as files, aimed by place.** A scene never names a bulb. It selects
   by room, fixture, role, position and nearness to named anchors.
5. **Agents are first-class users.** Everything the editor can do is an action
   an agent can call, with answers an agent can read. Checking a scene is
   deterministic and needs no lights.
6. **What you preview is what plays.** One compiler produces the frames for
   the preview, the live run and the saved scene.
7. **Safe in a home.** Nothing turns lights on unasked, a running scene is
   easy to stop and puts the lights back, and slow radio networks are not
   flooded.

## Not goals

- A general map of the home for every purpose. Lightstage places lights and
  the anchors scenes aim at; it imports from projects that map everything.
- A dashboard floor plan. A card may come later, but the plan is a means.
- Music or screen sync, strobes, or anything needing tens of updates a second
  on ordinary bulbs. Slow, held scenes are the strong point.
- A separate app, cloud service or account.

## Shape

```
                 ┌────────────────────────── Home Assistant ─────────────────────────┐
 person ── panel (TypeScript) ──┐                                                    │
                                ├─ websocket / actions ── integration (Python)       │
 agent ── tool set / MCP ───────┘        │                                           │
                                         ├─ layout store (versioned file in storage) │
                                         ├─ importers  → layout                      │
                                         ├─ compiler   scene + layout → frames       │
                                         ├─ player     frames → back-ends → lights   │
                                         └─ scene entities, so scenes work in        │
                                            automations, voice and other apps        │
                 └───────────────────────────────────────────────────────────────────┘
```

- **Integration (Python).** Home Assistant integrations run inside its Python
  process, so this is the only choice for the part that must run with no
  dashboard open. The work is small geometry on tens of lights; the limit is
  the radio network, not the language.
- **Panel (TypeScript).** The layout editor and scene preview. It asks the
  integration for frames and never computes them itself.
- **Installed through the Marketplace** as a custom integration, so it works
  on every installation type. No app (add-on) is required.

## The layout

One versioned document per home, stored by the integration. Units are metres;
the editor may show feet. Each floor has its own origin; `z` is height above
that floor.

```yaml
version: 1
floors:
  - id: ground
    rooms:
      - id: living
        area: living_room            # the Home Assistant area, if any
        outline: [[0, 0], [5.2, 0], [5.2, 4.1], [0, 4.1]]
    anchors:                         # places scenes can aim at
      - {id: sofa, at: [1.4, 3.2]}
      - {id: tv, at: [4.9, 2.0]}
      - {id: window, at: [2.6, 0]}
    fixtures:
      - id: chandelier
        room: living
        shape: ring                  # ring | row | grid | single | path
        lights:
          - {entity: light.chandelier_1, at: [2.6, 2.0, 2.3]}
          - {entity: light.chandelier_2, at: [2.9, 2.2, 2.3]}
      - id: reading_lamp
        room: living
        lights:
          - entity: light.reading_lamp
            at: [0.9, 3.4, 1.4]
            role: task
            mount: floor
            beam: down
```

What a light records:

| Field | Values | Notes |
|---|---|---|
| `at` | x, y, z in metres | `z` may be left out; the mount gives a default |
| `role` | task, general, ambient, accent, decorative | What the light is for. Guessed from fixture and name, always editable |
| `mount` | ceiling, wall, table, floor, strip | |
| `beam` | omni, down, up, aimed | `aimed` takes a direction |
| capabilities | read from Home Assistant | Colour modes, white range, lowest level that holds. Not typed by hand |
| quirks | per light or per integration | For example "repaint twice", "no faster than one command a second" |

A strip or string is a fixture with `shape: path` and a list of points, so one
entity can cover a length of wall.

The format carries no project name and can hold points that are not lights,
so other tools can read and write it.

## Scenes

A scene is a small file. It selects lights by place and character, orders
them, and paints them in layers. Later layers repaint earlier ones.

```yaml
version: 1
name: Evening
step: 20            # seconds between steps; leave out for a still scene
fade: 8
layers:
  - where: {room: living, role: [general, ambient]}
    order: {from: window}
    gradient: [dusk_blue, amber]      # along the order
  - where: {fixture: chandelier}
    order: ring
    pattern: [amber, rose]
    shift: 1
  - where: {nearest: {to: sofa, count: 2}}
    colour: warm_white
    level: 40%
  - where: {role: task}
    leave: true                        # never touched by this scene
```

Selecting: `room`, `floor`, `fixture`, `role`, `mount`, bounds in metres or
anchor names, `nearest`, `within` a distance, `above`/`below` a height, and
`except`. Ordering: an axis, a ring, outward from an anchor, along a path, by
height. Painting: one colour, a pattern, a gradient, a sequence in time.

Colours come from a palette the home keeps: names for colours that were
judged by eye on the real bulbs. A starter palette ships with the project.

Checking a scene answers, without touching a light: which lights each layer
selects, what every step sets, what the scene cannot do on these bulbs (a
colour on a white-only bulb, a level below what holds), and how many commands
a step costs against what the network can carry.

## Playing

The compiler turns scene plus layout into frames: for each step, what each
light should be. The player sends frames through back-ends.

- **Generic back-end.** Ordinary `light.turn_on` calls. It merges lights that
  get the same paint into existing groups where it can, keeps to a command
  budget per network, skips a late frame and never queues it, and retries
  bulbs that did not answer.
- **Later back-ends**, chosen per light when available: Hue entertainment
  streaming, WLED, ESPHome. They exist to make motion smoother, and a scene
  must still play without them.
- **Manners.** Starting a scene records what the lights were; stopping puts
  them back unless told to hold. A scene stops when its lights are switched
  off by someone. Lights no layer mentions are not touched. Integrations that
  repaint lights on a schedule (such as Adaptive Lighting) are detected and
  asked to stand aside for the lights in play.

A saved scene appears as a Home Assistant scene entity, so automations, voice
assistants and other apps can start it.

## For agents

The same operations back the panel and the agent tools:

- read the layout, or a compact description of one room;
- find lights: by place, role, nearness; "what is near the sofa";
- add, move and describe lights, fixtures, rooms and anchors;
- blink a light so a person can say where it is;
- check a scene and read its frames as a table;
- render a preview image of a scene on the plan;
- play, stop, save.

They are registered as Home Assistant actions and as an AI tool set, so they
reach Assist conversation agents and Home Assistant's built-in MCP server
without a separate server. The repository also carries a skill: the written
method for setting up a home and designing a scene with a person in the room,
including what is only learned by looking (blues read dimmer than reds; late
at night, dim).

Rules for agents, enforced by the integration and not by trust: checking and
previewing never touch lights; playing needs an explicit call; a scene that
would exceed the network budget is refused with the reason.

## Getting a layout

All routes write the same document, and all can be mixed.

| Route | What it gives | Stage |
|---|---|---|
| Draw in the panel | Rooms over an optional plan image with one known length for scale; drag lights on | 2 |
| Blink and place | The panel or agent blinks each unplaced light; the person taps where it is | 2 |
| Type or generate | The file itself, by hand or by an agent from a description or photos | 1 |
| 3D scan import | Rooms, heights and openings from an Apple RoomPlan export (USDZ or JSON); lights are then placed on it | 3 |
| Existing plans | Light positions from an ha-floorplan SVG, Spatial Context, Device Floorplan | 3 |
| Vendor layouts | Positions already entered elsewhere: Hue entertainment areas, Nanoleaf panels | 3 |
| Camera identification | Point a phone at the room while lights blink in turn; positions are found from the video | 4, research |

Camera identification is the least certain. Hue does it in a native app with
the phone's motion tracking. From a browser panel it may need a companion
route, and it will be a research spike before it is a promise. Blink and
place covers the need until then.

## Privacy and safety

- A layout is a floor plan. It stays in Home Assistant's storage. Exports and
  preview files say what they contain. The repository holds only a made-up
  example house, and checks reject anything that looks like a real layout.
- The panel and actions are for administrators.
- No network calls leave the home. No telemetry.

## Neighbours

Lightstage is not the first project to join positions and light. It aims to
work alongside these, and thanks them for showing the way:

- **HA LightFX**: layouts on a grid and fixed effects for any light.
- **Light Floorplan**: a drawn plan, blink to place, scenes from geometry, and
  careful Zigbee rate limiting.
- **PadSpan HA**: a full floor plan and presence product with RoomPlan import.
- **Spatial Lights Card**, **Spatial Context**, **Device Floorplan**,
  **ha-floorplan**: places for devices on a plan, which Lightstage can import.
- **Philips Hue SpatialAware**: camera-scanned positions for Hue scenes.

What Lightstage adds is the pairing of an open layout format that records
what each light is for, scenes written by place in a file, and a complete
agent interface.

## Stages

Each stage ends in a tagged release that is useful on its own.

1. **Core.** Layout store and format, compiler with tests, generic player
   with budgets and restore, actions and agent tool set, scene entities, the
   example house, the skill. A home can be set up and scenes designed by an
   agent or by editing files.
2. **Panel.** Plan editor, drag and blink placement, roles, scene preview.
3. **Importers.** RoomPlan scans, existing plans, vendor layouts.
4. **Reach.** Strips along paths, faster back-ends, camera identification.

## How the project is run

- `main` accepts changes only through pull requests with passing checks.
  Contributors' pull requests need a maintainer's approval; checks from forks
  run only after a maintainer allows them.
- Users receive tagged releases only. Release tags can be made only by
  maintainers.
- The layout and scene formats are versioned. A change to either needs an
  issue first and a migration.
- Tests run against the example house and a simulated set of lights, so no
  contributor needs particular hardware.

## Open questions

1. The exact file a 3D scan pipeline should hand over: RoomPlan's own export
   only, or also a simpler neutral file that any scanner could be converted
   to.
2. Whether gradients interpolate in a perceptual colour space, and how to
   treat lights that can only do white.
3. Whether the palette is per home only, or also shareable.
4. How much of a scene a voice or chat agent should be allowed to change
   without a person confirming.
