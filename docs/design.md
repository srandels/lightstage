# Lightstage design

Status: stages 1 (the core) and 2 (the panel) are built, without a release;
stages 3 and 4 are a plan. Comments in
issues are welcome.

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
  integration for frames and never computes them itself. More in
  [The panel](#the-panel).
- **Installed through the Marketplace** as a custom integration, so it works
  on every installation type. No app (add-on) is required.

## The layout

One versioned document per home, stored by the integration. Units are metres;
the editor may show feet. Each floor has its own origin; `z` is height above
that floor.

The layout is a map of **spots**: places where a light is. A spot can exist
before anyone knows which bulb is in it (`entity: null`). That is how a
layout normally starts, whether it came from a scan, a drawing or a
description: positions first, bulbs matched to them afterwards.

```yaml
version: 1
floors:
  - id: ground
    accuracy: 0.1                    # metres: how far positions can be trusted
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
        group: light.chandelier      # the entity that switches all of it, if any
        switch: living_wall          # fixtures with the same name share a wall switch
        lights:                      # in physical order: around the ring
          - {entity: light.chandelier_1, at: [2.6, 2.0, 2.3]}
          - {entity: light.chandelier_2, at: [2.9, 2.2, 2.3]}
          - {entity: null, at: [2.6, 2.4, 2.3], estimated: true}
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
| `entity` | a `light` entity, or null | Null is a spot whose bulb has not been matched yet. Scenes skip it and `check` lists it as waiting |
| `at` | x, y, z in metres | `z` may be left out; the mount gives a default |
| `label` | short text | What the spot is called on the labelled drawing (`K1`, `L3`). Made from the fixture and its place in it when left out |
| `estimated` | true | The position was not measured: placed by eye, or the height guessed. Shown differently on the drawing so a person knows what to check |
| `role` | task, general, ambient, accent, decorative | What the light is for. Guessed from fixture and name, always editable |
| `mount` | ceiling, wall, table, floor, strip | |
| `beam` | omni, down, up, aimed | `aimed` takes a direction |
| capabilities | read from Home Assistant | Colour modes, white range, lowest level that holds. Not typed by hand |
| quirks | per light or per integration | For example "repaint twice", "no faster than one command a second" |

A fixture lists its lights in physical order: around a ring, along a row.
That order is what a pattern runs along when a scene does not ask for
another, and it is the order a person reads colours off in when bulbs are
being matched to spots.

Lights that lose power together are recorded: fixtures that give the same
`switch` name hang off one wall switch. A scene cannot light one without the
others having power, `check` says so, and the player treats them going
unavailable together as someone using the switch. `group` names the entity
that switches a whole fixture, where there is one, so the player can send one
command when every light in it gets the same paint.

`accuracy` on a floor says how far its positions can be trusted (a phone scan
gives about 0.1 m). Selecting by distance closer than that is reported by
`check`.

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

Selecting: `room`, `floor`, `fixture`, `role`, `mount`, `beam`, bounds in
metres or anchor names, `nearest`, `within` a distance, `above`/`below` a
height, and `except`. Ordering: as the fixture lists them, an axis, a ring,
outward from an anchor, by height; along a strip's path comes with strips in
stage 4. Painting: one colour, a pattern, a gradient, a sequence in time, or
`leave`. Every field is in [scenes.md](scenes.md).

A level is a percentage, a raw brightness (`2/255`), or `lowest`: the lowest
level that holds on each light. Dim scenes are the ones people keep, so the
bottom of the range has to be reachable and exact.

Colours come from a palette the home keeps: names for colours that were
judged by eye on the real bulbs. A starter palette ships with the project.

Checking a scene answers, without touching a light: which lights each layer
selects, what every step sets, what the scene cannot do on these bulbs (a
colour on a white-only bulb, a level below what holds) and what they get
instead, which spots it selects that have no bulb yet, and how many commands
a step costs against what the network can carry.

## Playing

The compiler turns scene plus layout into frames: for each step, what each
light should be. The player sends frames through back-ends.

- **Generic back-end.** Ordinary `light.turn_on` calls. Lights that get the
  same paint share one command, and a fixture whose lights all get the same
  paint is addressed through its `group`. It keeps to a command budget per
  network (a network is the integration a light comes from; the budget is an
  option, four commands a second unless changed), skips a late frame and
  never queues it, and retries bulbs that did not answer.
- **Later back-ends**, chosen per light when available: Hue entertainment
  streaming, WLED, ESPHome. They exist to make motion smoother, and a scene
  must still play without them.
- **Manners.** Starting a scene records what the lights were; stopping puts
  them back unless told to hold. A scene stops when one of its lights is
  switched off by someone, and then nothing is put back or turned on again:
  the person wanted it off. A moving scene whose time is up (`lasts`) leaves
  the lights as they are, because putting back what was there hours earlier
  could mean bright lights in the night. Lights no layer mentions are not
  touched. Integrations that repaint lights on a schedule (such as Adaptive
  Lighting) are detected and asked to stand aside for the lights in play, and
  are given them back afterwards.
- **What real bulbs taught.** A bulb sometimes does not answer, most often
  when a scene starts from bright lights: the first frame is painted twice,
  what the lights report is compared with what was asked, and a command that
  fails is repeated. A light that is dark comes on already in the scene's
  colour, and only then is Adaptive Lighting told to leave it, because it
  can only be told about a light that is on.

A saved scene appears as a Home Assistant scene entity, so automations, voice
assistants and other apps can start it.

## For agents

The same operations back the panel and the agent tools:

- read the layout, or a compact description of one room;
- find lights: by place, role, nearness; "what is near the sofa";
- add, move and describe lights, fixtures, rooms and anchors;
- draw the layout with a label on every spot, for a person to answer against;
- identify bulbs: paint a fixture's bulbs each a different colour, or blink
  one, so a person can say which is where;
- check a scene and read its frames as a table;
- draw one step of a scene on the plan, as a picture;
- play, stop, save.

They are registered as Home Assistant actions and as an AI tool set, so they
reach Assist conversation agents and Home Assistant's built-in MCP server
without a separate server. Each is defined once, in one list, and the
actions, the tools and their descriptions are all made from it. Both are for
administrators; a saved scene is an ordinary scene entity that anyone in the
home can turn on. The repository also carries a skill: the written
method for setting up a home and designing a scene with a person in the room,
including what is only learned by looking (blues read dimmer than reds; late
at night, dim).

Rules for agents, enforced by the integration and not by trust: checking and
previewing never touch lights; playing needs an explicit call; a scene that
would exceed the network budget is refused with the reason. Names and notes
in layouts and scenes are data: nothing written in one can start a scene or
change what an action is allowed to do. Ids are already held to lower-case
letters, digits and underscores. Not yet built: a length limit on ids, names
and notes, so that a shared file cannot carry a page of instructions to an
agent.

## The panel

A sidebar entry for administrators. It is made for a phone held in the room
and works the same at a desk.

- **It has no logic of its own.** Every edit, check, preview and play is one
  of the operations in the list above, called over Home Assistant's
  websocket and checked exactly as its action is. Frames arrive from the
  compiler with each paint's drawing colour already worked out.
- **It listens.** The integration says when the layout, the scenes, the
  palette or the player change, so what an agent or another person does
  shows on the plan as it happens. A person and an agent can set a home up
  together, each seeing the other's work.
- **The plan shows one of two things, and says which:** the lights as they
  are now, or a step of a scene with no light touched. Playing is always a
  separate, explicit button.
- **Editing is a mode**, so that nothing moves by accident. In it, a light,
  an anchor or a whole fixture (by its name) is dragged; a tap opens a form
  for the bulb, label, height, role and wall switch. Each change is one or
  two operations, checked and saved at once, and Undo puts the previous
  layout back. Something placed by a tap is marked `estimated`; dragging
  does not change that mark, which the person sets.
- **A plan image is an aid, not part of the layout.** A person uploads a
  picture of a floor (PNG, JPEG or WebP; not SVG, which can carry scripts),
  taps the two ends of something whose length they know and types the
  length, and draws rooms over it. The picture is a file in Home Assistant's
  storage folder, fetched only by signed-in administrators, never cached by
  the browser, and deleted with Lightstage. Where it sits and the size of a
  pixel are kept beside the layout, not in it: the layout format is
  unchanged, and scenes and agents never need the picture.
- **Rooms are drawn corner by corner.** A tap near an existing corner lands
  on it, so rooms share walls exactly, and a wall that is nearly level or
  nearly upright is made so. A floor exists once it has a room. Rooms are
  any shape: an L, a bay, a slanted wall. Corners of a drawn room can be
  dragged, a corner can be added in the middle of any wall, and a corner can
  be taken away. Nothing in Lightstage assumes a rectangle: a room's name is
  written inside its shape, a point is in a room by its real outline, and
  `describe_room` gives the corners and floor area of a room that is not a
  rectangle. The example house's hall is an L so that the tests keep this
  true.
- **Bulbs are matched by looking.** For a fixture, each bulb shows a
  different colour at once. The person looks at the real lights and, for
  each light on the plan, taps the colour it is showing. Nothing is saved
  until they say so; saving or cancelling puts the lights back, and so does
  three minutes. More bulbs than colours take turns. A bulb that cannot show
  colour blinks on its own, and the person taps the light that blinked. The
  panel asks; `identify` and `match_bulbs` do the work, as they do for an
  agent.
- **A layout file can be brought in.** A draft from the scan tool, or a
  layout from anywhere else, is chosen in the panel. Its floors replace the
  floors with the same ID and join the others, so a scan of one storey does
  not disturb the rest of a home. It is checked like any other change and
  Undo takes it back.
- **Scenes are written as text** in the panel, with the check and the
  preview updating as you type. A scene editor with controls is not planned
  for this stage: the format is small, and an agent writes it well.
- **How it is built.** TypeScript and Lit, as Home Assistant's own panels
  are, bundled into one file by esbuild. The built file is committed, because
  an install from the repository runs no build; the `checks` job builds it
  again and fails if the committed file differs. The file's address carries
  its digest, so a browser never shows an old panel after an update.
- **English only for now.** The panel's words are not yet in the translation
  files.

It is built in four parts: see and play; edit; draw; match.

## Getting a layout

All routes write the same document, and all can be mixed.

| Route | What it gives | Stage |
|---|---|---|
| Draw in the panel | Rooms over an optional plan image with one known length for scale; drag lights on | 2 |
| Identify and place | The panel shows a fixture's bulbs in different colours, or blinks one; the person taps where each is | 2 |
| Type or generate | The file itself, by hand or by an agent from a description or photos | 1 |
| 3D scan import | A textured mesh (`.glb`, such as a Polycam export) becomes rooms, heights and proposed light spots, which a person confirms; an Apple RoomPlan export (JSON; its USDZ is not read) becomes rooms, heights and anchors, with no lights | 3 |
| Existing plans | Light positions from Spatial Context or Device Floorplan, where the plan there has been measured. See [Other plans](#other-plans) | 3 |
| Vendor layouts | Hue entertainment areas, as places within a room. See [Other plans](#other-plans) | later |
| Camera identification | Film the room on a phone while the lights run a coded pattern; which bulb is which is read from the video. See [Camera identification](#camera-identification) | 4, after a phone test |

### The setup method

Whatever the route, setting up a home follows the same rounds. The first
layout of a real home was made this way, and the skill teaches it.

1. **Spots first.** Get positions with no bulbs: every spot has `at` and
   `entity: null`. Rooms and anchors (sofa, TV, table) go in at the same time.
2. **A labelled drawing.** The layout is drawn with a short label on every
   spot, over the scan image when there is one. This is what the person looks
   at and answers against: "L3 is not a light, it is the window", "there is
   one more between K2 and K3".
3. **A correction round.** The person supplies what no scan or drawing knows:
   missed and misplaced lights, the heights of hanging fixtures, where the TV
   is, which lights share a wall switch. Positions that were not measured are
   marked `estimated`.
4. **Match bulbs to spots by colour.** For one fixture at a time, every
   unmatched bulb that could belong to it is set to a different colour at
   once, and the person reads the colours off in the fixture's order. One
   answer matches a whole fixture; two dozen bulbs take about ten minutes.
   Bulbs that can only do white are blinked one at a time instead. The lights
   are put back afterwards.
5. **Roles.** Guessed from the fixture and name, then read back to the person
   to correct.

### Camera identification

Being built in stage 4. The pattern and the decoder exist
(`custom_components/lightstage/camera.py`), the `camera_pattern` action
plays the pattern, and the hub reads a video sent to
`/api/lightstage/camera`. The panel has the page for it: a light's form
offers Find its bulbs with a camera, which explains, starts the pattern,
and takes a video from the phone's camera or its files. The answer is shown
as a still with a numbered dot on each bulb found, and the person says, for
each light on the plan, which number it is: the same steps as matching by
colour, and nothing is saved until they save. Bulbs the video did not show
are offered for blinking. The QR hand-off and live view are not built. The plan comes from a desk
investigation in December 2026. Nothing has been run on a phone or met a
real video, and this section changes with what those find.

**What a camera can and cannot do here.**

| Job | How | Outlook |
|---|---|---|
| Say which bulb is which | The lights step through a coded pattern of on, off or colour. Frames are compared to see which bright spot carried which code. About five steps cover 24 bulbs | Feasible |
| Place ceiling lights roughly | One photo of a room. The person taps the ceiling's corners, and the room's known outline turns spots in the photo into positions, marked `estimated` | Perhaps: accuracy is unknown |
| Walk around and get positions in 3D, as the Hue app does | Needs the browser's AR feature | No: iPhone Safari does not have it. The 3D scan import covers this need |

So the camera is a faster way to do step 4 of the setup method, matching
bulbs to spots. It is not a way to get a layout.

**The rule that shapes it.** A web page may use the live camera only when it
is served over HTTPS. Most Home Assistant installs are opened at a plain
`http://` local address, and a phone app that has HTTPS for remote use often
switches to the plain address at home. Lightstage never asks a person to set
up HTTPS in order to scan. So there are two ways to capture, and the first
works everywhere:

1. **Record and upload, built first.** The page asks for a short video
   through an ordinary file picker, which needs no HTTPS. The pattern starts
   with every light flashing together, so decoding lines up on the flash and
   does not depend on timing. The video is decoded on the hub.
2. **Live view, built second.** On HTTPS only, the page shows the camera and
   marks lights as they are found. Without HTTPS the page offers record and
   upload, with no error.

**From a computer to a phone.** The panel on a computer shows a QR code that
opens the capture page on a phone. Both are signed in to the same Home
Assistant, so the hub holds the session and the computer's plan fills in as
results arrive. The link uses the address the person is on: no port is
assumed.

**Where it ends.** In the same place as matching by colour: proposed matches
on the plan, which the person confirms or corrects before anything is saved.
The lights are put back. Blinking one bulb and tapping stays as the way that
needs no camera.

**How it is built.** The pattern is played by the same player as a scene,
under the same budgets. The decoder is Python with numpy, which Home
Assistant's default setup already brings, and its tests make their own
videos, which show no real home.

**Playing and reading.** `camera_pattern` takes lights, a fixture or a
room, waits a few seconds so filming can start, and steps the lights on the
ordinary player; stopping or a new scene ends it, and the lights go back as
they were. Each step sends only what changes, and lasts long enough to send
every command twice over at the home's command rate, so a slow network
gets longer steps rather than a muddled pattern. The video is read with
PyAV, which Home Assistant's `stream` part brings, against the last pattern
played. The answer is where each light was seen, with a still of the lights
all on to show them over. The video sits in a temporary file only while it
is read and is deleted before the answer goes out.

**The pattern.** Steps of equal length. First off, on, off for every light
together: the flash. Then one step for each bit of a light's number, on
where the bit is 1, and a last step that makes each light's count of on
steps even, so a single misread shows. Numbers start at 1, so every light
comes on at least once after the flash and something that only changed with
the flash is not taken for a light. Nine steps cover 24 lights. On and off
only, so it works for bulbs with no colour.

**The decoder.** Frames are averaged down to small patches of brightness.
The start is wherever off, on, off stands out most, so the person need not
time anything. Only the later half of each step is looked at, since bulbs
take their time. Lights also light the room, so what the whole room rose by
is taken off each step. Then each patch is read on its own: near its bright
or near its dark in every step, or dropped. Patches with the same number
that touch are one sighting; the brightest sighting of a number is the
light and the others are counted as reflections. It returns where in the
picture each light was seen, how sure it is, and which lights it did not
find.

On made-up videos it finds 24 bulbs in one take, tells two bulbs side by
side apart, ignores a reflection and a screen that changed with the flash,
and still reads with heavy grain, bulbs that lag most of a step, dim shaded
lamps in a bright room, and a camera that brightens a dark room five times
over. It fails when the picture shakes by more than about a bulb's width,
and when the room is lit so strongly by the lights that it nearly matches
them. It does not line frames up with each other. What a real phone and
real bulbs do to it is not known.

**To find out on a phone before building:**

- whether the HTTPS rule holds inside the two Home Assistant phone apps as it
  does in browsers, and whether their file pickers offer to record a video;
- how well frame comparison finds bulbs in a bright room, behind shades, and
  when one fixture holds several bulbs;
- how accurate the one-photo placement is.

Order of work: the phone test; record and upload with the decoder; the QR
hand-off; live view; one-photo placement only if the test shows it is
accurate enough to be worth having.

### Other plans

Where each neighbour keeps its positions was read from its own code and
documents, and that decided what is worth bringing in.

| Source | What it holds | Decision |
|---|---|---|
| Spatial Context | Devices pinned on a floor, in metres once a length is measured, with a height; rooms by name. Handed over by its `get_map` action | Built |
| Device Floorplan | Devices in pixels of a plan image, with metres for a pixel once measured; rooms by Home Assistant area. Shown as a sensor's attributes | Built |
| ha-floorplan | An SVG whose shapes carry entity IDs. No scale, and positions sit under nested transforms | Later: needs an SVG reader and a known length from the person |
| Spatial Lights Card | Lights in percent of a canvas, in a card's settings. No scale, no rooms | Not planned |
| Hue entertainment areas | Each light between -1 and 1 on three axes within one area, on the bridge | Later: needs the room's real size and which way it faces, and the meaning of the axes checked on a real bridge |
| Nanoleaf panels | Each panel's place on the wall | Not planned while Home Assistant shows a set of panels as one light |

The `import_positions` action does the two that are built. It asks the
other project through its own public surface (an action, a sensor), or
takes its export as a document. It adds only lights: each thing on the
other plan that is a light, or a device with lights, becomes a fixture with
one spot at that place, in a room of the same name or area. Lights already
in the layout are left alone, so it can be run again. A plan with no
measured length is left out with a note that says so. A light with no
height is put at 2.4 m and marked estimated. Without `apply` it saves
nothing and returns the layout that would result.

It does not bring room outlines: neither project hands those over through
its public surface. And where a floor already has rooms drawn in
Lightstage, the two plans may not share a corner, so the person is told to
look and drag.

Both shapes were taken from the projects' sources; the action has not yet
been run against a working copy of either.

### Scans

A scan is processed by a script on a computer, not inside Home Assistant.
Meshes are large, the libraries that read them are heavy, and a person has to
look at pictures along the way. The script hands over a layout document, and
that document is the only thing Home Assistant receives.

From a textured mesh the script samples a coloured point cloud and renders
top-down images at a known scale (ceiling, below the ceiling, floor, walls),
each with a height map. Rooms are traced from the walls image and anchors
from the floor image. Light spots are proposed from the ceiling image: with
the lights on during the scan, recessed lights show as near-white blobs. So do
windows and glare, which is why every proposed spot is confirmed by a person
looking at a crop. Hanging fixtures are too thin to scan: only their ceiling
mounts show, so their heights come from a tape measure and are typed in
during the correction round.

RoomPlan exports give rooms, heights and openings directly but no lights, so
spots are added on top by drawing or description.

The script for textured meshes is built: `scan/`, run as
`python -m lightstage_scan mesh scan.glb`. What it settled:

- **It needs numpy and Pillow, and no 3D library.** It reads `.glb` itself.
  A compressed mesh is refused in words, not unpacked.
- **The scan is put into the layout's axes for the person.** The floor and
  ceiling are the two largest level surfaces a room's height apart. The scan
  is turned so its walls run square to the picture, and the plan's corner is
  the scan's corner, so the walls picture dropped into the panel as a plan
  image is already the right size and in the right place.
- **Rooms are not traced automatically.** The script gives one outline of the
  whole scanned space, following its real shape, taken from the ceiling
  because furniture hides the floor. A person divides it into rooms in the
  panel over the walls picture. Tracing rooms from walls by program is
  unreliable where a doorway is wide or a wall is glass.
- **Bright patches are sorted, not judged.** Small round ones are proposed as
  lights; large or long ones are set aside and still labelled, because the
  person may know better. Each has a crop to look at.
- **One storey at a time.**

It has now met one real scan, a whole storey with half a million triangles,
read in under five seconds. The floor, the ceiling
height, the squaring and the wall picture were right first time. Two things
were changed by it. A light caught at an angle can have a near-white heart
of a few specks, too small to have a shape, so a patch is now found by its
heart and judged by the glow around it; that found the lights it had
missed, with the glare still set aside. And real
walls wobble by a few centimetres, each wobble a corner, so the outline now
keeps within 10 cm of the scanned edge instead of 6. Hanging fixtures show
as a large glow with a hole in it and are set aside for the person, as
meant. No part of that scan is in the repository; the tests still build
their own rooms.

The script for RoomPlan is built too: `python -m lightstage_scan roomplan
Room.json`. A room's outline is its floor's own polygon, so an L stays an L;
where an export has no floor the walls are walked end to end. Doors,
windows and furniture become anchors, and RoomPlan's section labels name the
rooms. A room whose ceiling is not level gets one height and a note. The
JSON's shape was taken from real public exports (version 2, iOS 17 and
later) and the script was run on several of them; none is in the repository,
and the tests build their own.

## Privacy and safety

- A layout is a floor plan, and so is a plan image. They stay in Home Assistant's storage. Exports and
  preview files say what they contain. The repository holds only a made-up
  example house, and checks reject anything that looks like a real layout.
- A video or photo of a room is home data. It is decoded on the hub, sent
  nowhere, and deleted after decoding unless the person asks to keep it.
- The panel and actions are for administrators.
- No network calls leave the home. No telemetry. A check enforces this (see
  Supply chain and untrusted input).

## Supply chain and untrusted input

A custom integration runs inside Home Assistant's own process with no
sandbox. Whatever ships in a release can read every token and reach every
device in the home, and the Marketplace installs what is at a release tag
without verifying anything about it. Nothing Lightstage does can change that, so
the plan is to have very little that can be compromised, to make the release
path hard to tamper with, and to treat every file from outside as hostile.

These are rules, not intentions. Where a rule can be checked by a machine it
is, by `tools/check_repo.py`, which runs inside the required `checks` job.
The check is a tripwire that makes a risky change obvious in review. It is
not proof that code is safe, and it does not replace reading the change.

### What we ship

- **No runtime dependencies.** The manifest has no `requirements`. Anything
  listed there is installed by pip on every user's machine, outside our
  review. The integration uses the Python standard library and what Home
  Assistant itself ships and pins (PyYAML, numpy, Pillow, and the video
  reader its stream part brings). If more is ever truly needed, a small
  reviewed piece is copied into the repository with its licence and origin;
  it is not fetched at install time. *Checked.*
- **No calls out, no processes, no code from data.** The integration does
  not import a network client, Home Assistant's own client helpers included,
  or anything that starts a program, and does not use `eval`, `exec`,
  `pickle` or unsafe YAML loading. It reaches lights only through Home
  Assistant. The one networking import allowed is `aiohttp.web`, which is
  how an integration serves its own pages to a signed-in administrator. This
  is what makes "no network calls leave the home" true, and it means a
  malicious addition has to add an import that stands out. *Checked.*
- **A small, locked panel.** npm is the most likely way in. The panel has
  one dependency that ships (Lit) and two build tools, all at exact versions
  in a committed lockfile. A new one is justified in its pull request.
  Installs use `npm ci` with packages' install scripts turned off. The panel
  loads nothing from the internet at run time: no CDN scripts, fonts or
  images. *Lockfile and script setting checked.*
- **The built panel is committed, and CI proves it.** Nobody can review a
  minified file by eye, so CI builds the panel from source on every change
  and fails if the committed file differs by a byte. What ships is what the
  reviewed source builds, whoever's computer built it.
- **Slow updates.** Dependency updates arrive as pull requests, at least two
  weeks after the new version was published, so a hijacked release has time
  to be caught elsewhere first. A security fix may come sooner, by hand.
- **The scan tool is kept apart.** It runs on a person's computer, not in
  Home Assistant, and the only thing that crosses over is a layout document,
  which is checked like any other. It needs numpy, Pillow and PyYAML and
  reads meshes itself, so no 3D library is installed. That boundary stays:
  heavy readers of large outside files do not move into the integration.

### How a release is made

- **A release is a tag, and nothing else.** The Marketplace fetches the
  repository's files at the release tag. There is no build step and no
  uploaded archive between the reviewed source and what is installed, and
  none is added without changing this section. If one is ever needed, it is
  built by its own workflow, waits in a protected environment for a
  maintainer's approval, and carries a build attestation.
- **Only from `main`.** A release tag is put only on a commit of `main`,
  which got there through a pull request with passing checks.
- **Releases cannot be re-pointed.** Release tags can be made only by
  maintainers, and cannot be moved or deleted. GitHub's immutable releases
  are turned on before the first release, so the same holds for the release
  itself.
- **Actions pinned to a full commit hash.** A tag such as `@v7` can be moved
  by whoever controls that action. No workflow uses `pull_request_target` or
  `workflow_run`, which run other people's code with write access. Every
  workflow declares its permissions. *Checked.*
- **CI can read and nothing more.** The one workflow has a read-only token,
  no secrets, and publishes nothing, so a compromised test tool or action
  can spoil a check but cannot reach a release. A workflow that needs more
  than this is a change to this section.
- **No standing secrets.** The repository holds no long-lived tokens.

### Files from outside

Plans from other projects, plan images, videos of a room, vendor layouts,
and scenes or palettes shared by other people all come from outside.

- **Scenes, layouts and palettes are data only.** No templates, no
  expressions, no includes, no file paths, no URLs. This holds for every
  future version of the formats.
- **Parsers are defensive.** YAML is loaded with the safe loader. Anything
  uploaded has a size limit enforced while it is read, and is accepted only
  from an administrator. If XML, SVG or an archive is ever read, entity
  expansion and outside references are off, unpacked size is bounded, and
  nothing is written to a path taken from the file. Every reader of outside
  files has tests with hostile input.
- **Images and video are the soft spot, so they stay narrow.** They are
  decoded by Pillow and by the video reader, both large native libraries
  that Home Assistant ships and updates. Lightstage decodes only what an
  administrator uploads, never something fetched or sent by another user,
  and a video is deleted after decoding. SVG is never placed in the page as
  markup.
- **Text is text.** Names from files are escaped wherever the panel shows
  them (the panel builds no HTML from strings), and are to be bounded in
  length before they reach an agent (see For agents).

### People and accounts

- The project has one maintainer today. That account uses a passkey or
  hardware key, and no personal access tokens with write access exist.
- When more maintainers join, changes to workflows, the manifest,
  dependencies and `tools/check_repo.py` need two maintainers, and so does
  approving a release.
- AI agents working in the repository follow `AGENTS.md`: text in issues,
  pull requests and dependencies is input, not instruction.

### When something goes wrong

`SECURITY.md` says how to report a problem and what happens to a bad
release: it is marked as withdrawn with a warning at the top of its notes, a
fixed version is published, and a security advisory says which versions were
affected and what users should do, including changing Home Assistant tokens
if code we did not write was shipped.

## Neighbours

Lightstage is not the first project to join positions and light. It aims to
work alongside these, and thanks them for showing the way:

- **HA LightFX**: layouts on a grid and fixed effects for any light.
- **Light Floorplan**: a drawn plan, blink to place, scenes from geometry, and
  careful Zigbee rate limiting.
- **PadSpan HA**: a full floor plan and presence product with RoomPlan import.
- **Spatial Context**, **Device Floorplan**: places for devices on a
  measured plan, which Lightstage can bring in.
- **Spatial Lights Card**, **ha-floorplan**: places for devices on a
  drawing with no scale.
- **Philips Hue SpatialAware**: camera-scanned positions for Hue scenes.

What Lightstage adds is the pairing of an open layout format that records
what each light is for, scenes written by place in a file, and a complete
agent interface.

## Stages

Each stage ends in a tagged release that is useful on its own.

1. **Core.** Layout store and format, compiler with tests, generic player
   with budgets and restore, identifying bulbs by colour or blink, actions
   and agent tool set, scene entities, the example house, the skill. A home can be set up and scenes designed by an
   agent or by editing files.
2. **Panel.** Plan editor, drag and blink placement, roles, scene preview.
3. **Importers.** Scan scripts for textured meshes and RoomPlan, and light
   positions from other measured plans.
4. **Reach.** Strips along paths, faster back-ends, camera identification.

## How the project is run

- `main` accepts changes only through pull requests with passing checks.
  Contributors' pull requests need a maintainer's approval; checks from forks
  run only after a maintainer allows them.
- Users receive tagged releases only. Release tags can be made only by
  maintainers, on a commit of `main`; nothing is built or uploaded by hand.
- The supply chain rules above are part of the required check. Changing a
  rule, or the check itself, is a change to this document.
- The layout and scene formats are versioned. A change to either needs an
  issue first and a migration.
- Tests run against the example house and a simulated set of lights, so no
  contributor needs particular hardware.

## Open questions

Settled: a scan pipeline hands over a layout document, the same file every
other route writes, with spots that have no bulbs yet. There is no separate
scan file format. Any scanner whose output can be turned into a layout
document is supported by writing that conversion; the project ships one for
textured meshes and one for RoomPlan in stage 3.

1. Whether gradients should interpolate in a perceptual colour space. For
   now a gradient between two whites stays white (even steps in mireds) and
   any other goes the short way round the hue wheel. A light that can only do
   white takes the level and ignores the colour, and `check` says so.
2. Whether the palette is per home only, or also shareable.
3. How much of a scene a voice or chat agent should be allowed to change
   without a person confirming.
