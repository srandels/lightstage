# Lightstage

Light scenes for Home Assistant that know where your lights are.

Lightstage keeps a map of your home's lights (where each one is, what kind of
light it gives) and uses it to design scenes and slow effects by place: warm
over the sofa, a gradient from the window to the door, a colour that travels
around the chandelier. It works with any light Home Assistant can control, and
it is built so that an AI agent can set it up and design with it as easily as
a person can.

![The example house with the Evening scene on it](docs/images/example-evening.svg)

A scene is a small file that never names a bulb:

```yaml
name: Evening
level: 40%
layers:
  - where: {room: [living, kitchen], role: general}
    order: {from: window}
    gradient: [soft_white, candle]
  - where: {fixture: chandelier}
    order: ring
    pattern: [amber, rose]
  - where: {nearest: {to: sofa, count: 2}}
    colour: warm_white
    level: 60%
  - where: {role: task}
    leave: true
```

## Status

**Stages 1 and 2 of 4 are built: the core and the panel.** There is no
release yet. The panel shows the plan and the scenes, can check, preview,
play and save scenes, and can build a layout: draw rooms over a floor plan
picture, add, move, describe and remove lights and anchors, and find out
which bulb is where by showing each in a different colour.

| | |
|---|---|
| Built | The layout and scene formats, the scene compiler and checker, the player for any Home Assistant light, 27 actions, the same as an AI tool set, saved scenes as scene entities, a panel in Home Assistant's sidebar, a made-up example house with simulated lights |
| Being built | Stage 3, importers. A script that turns a textured 3D scan (`.glb`) into pictures to check, proposed light spots and a draft layout is in [`scan/`](scan/README.md); it has read one real scan of a whole storey. The same tool reads Apple RoomPlan exports into rooms and anchors. The `import_positions` action takes the places of lights from Spatial Context or Device Floorplan; it has not yet met a running copy of either. Stage 4 has begun with the decoder for camera identification, which reads which bulb is which from frames of a video; the `camera_pattern` action plays the pattern and the hub reads an uploaded video, but the panel has no page for it yet and no real video has been read |
| Not built yet | Importers for ha-floorplan drawings and Hue entertainment areas. Faster back-ends (Hue entertainment, WLED, ESPHome). Patterns along a strip: a strip is one light for now |
| Tried on | Simulated lights only, in tests and in a local Home Assistant 2026.12. The player's manners come from a private predecessor that ran on real Zigbee bulbs, but this code has not yet driven real ones. Treat it as early |

The plan is in [`docs/design.md`](docs/design.md).

## Try it

You need Home Assistant 2026.12 or newer. A test installation is the right
place for now.

1. In Home Assistant's Marketplace (formerly HACS), add
   `https://github.com/srandels/lightstage` as a custom repository of type
   *Integration*, install **Lightstage**, and restart Home Assistant. With no
   release yet this installs the `main` branch.
2. *Settings → Devices & services → Add integration → Lightstage*. Tick
   **Add the example house**. This creates simulated lights
   (`light.example_...`), a layout and three scenes. Nothing real is touched.
3. Open **Lightstage** in the sidebar. You see the plan of the example house
   with every light on it. Pick a scene to see it on the plan, step by step,
   without touching a light; **Play on the lights** puts it on the simulated
   lights, and the plan then shows them as they are. **Stop** puts them back.
   **Edit layout** lets you drag lights about, add one, and say what kind of
   light each is; **Undo** takes the last change back.

The same things, and everything the panel cannot do yet, are actions:

1. In *Developer tools → Actions*, check a scene. This never changes a light:

   ```yaml
   action: lightstage.check_scene
   data:
     scene: evening
   ```

   The answer says which lights each layer selects, what the lights cannot
   do, and what a step costs the network.
2. Read every step as a table with `lightstage.scene_frames`, or get a
   picture of it on the plan with `lightstage.draw_layout`.
3. Play it, then put the lights back:

   ```yaml
   action: lightstage.play_scene
   data:
     scene: carousel
   ```

   ```yaml
   action: lightstage.stop
   ```

   The saved scenes are also ordinary scene entities: `scene.evening`,
   `scene.carousel`, `scene.night`.
4. Write your own. `scene` takes a saved scene's ID, or a whole scene as in
   [`docs/scenes.md`](docs/scenes.md); the examples are in
   [`examples/scenes`](examples/scenes).

For a real home, leave the example house off. In the panel, start a floor,
add a floor plan picture if you have one and say how long one thing on it
is, draw the rooms, and add the lights. Then tap a light and choose Find its
bulbs: each bulb shows a different colour, and you tap the colour each light
on the plan is showing. Or build the layout with the actions
(`set_room`, `set_fixture`, `identify`, `match_bulbs` and the rest), or hand
the job to an agent. The layout format is in
[`docs/layout.md`](docs/layout.md).

## With an AI agent

Every action is also a tool in a tool set called **Lightstage**, registered
with Home Assistant itself. So:

- **Home Assistant's MCP server** integration serves the tools to any MCP
  client (Claude, and others) with no extra server.
- **Assist conversation agents** can be given the Lightstage tool set in
  their options.

The tools and actions are for administrators. Checking and drawing never
touch a light; playing and identifying say plainly that they do.

[`skills/lightstage/SKILL.md`](skills/lightstage/SKILL.md) is the method for
an agent: how to set up a home with a person in the room (positions first, a
labelled drawing to answer against, matching bulbs by colour) and how to
design a scene by eye.

## What it does to your lights

- Nothing, until you play a scene or identify bulbs.
- Playing records what the lights were. `stop` puts them back.
- Switch off any light a scene has on and the scene stops.
- Lights a scene does not mention are never touched.
- Commands are paced (four a second for each network unless you change it),
  so a Zigbee network is not flooded.
- If Adaptive Lighting is installed, it is asked to leave the scene's lights
  alone, and gets them back afterwards.
- Your layout stays in Home Assistant's storage, and so does a floor plan
  picture you add: only administrators can see it, and it is deleted with
  Lightstage. Nothing leaves your home.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md). Every
change goes through a pull request with passing checks; nobody pushes to
`main`.

A layout is a floor plan of someone's home. Never post a real one in an issue
or a pull request: use the made-up example house.

To run the checks yourself (Python 3.14):

```bash
pip install -r requirements_test.txt
```

```bash
ruff check . && ruff format --check . && pytest -q
```

The panel is in `panel/` (Node 22 or newer). Its built file,
`custom_components/lightstage/frontend/lightstage-panel.js`, is committed:
build it and commit the result with any change to the panel.

```bash
cd panel && npm ci && npm run typecheck && npm test && npm run build
```

## Licence

[MIT](LICENSE).
