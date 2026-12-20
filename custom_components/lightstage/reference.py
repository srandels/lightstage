"""The scene and layout formats in brief, for an agent to read before writing.

Pure Python. An agent that reaches Lightstage through Home Assistant cannot
open the repository's docs, so the essentials travel with the integration.
docs/scenes.md and docs/layout.md say the same at more length; a test checks
that every key the code accepts is named here.
"""

SCENE_FORMAT = """\
A scene is a mapping. It never names a bulb.

name: Evening            # required
description: ...         # optional
icon: mdi:weather-sunset # optional
step: 20                 # seconds between steps; leave out for a still scene
fade: 4                  # seconds each change takes (default 2)
lasts: 120               # minutes a moving scene runs (default 180)
level: 40%               # level for colours that say nothing else (default 50%)
levels: {indigo: 45%}    # level by colour name
version: 1               # optional
layers:                  # in order; a later layer repaints an earlier one
  - where: {...}         # which lights
    order: ...           # the order a pattern or gradient runs along
    pattern: [amber, rose]  # exactly one of colour, pattern, gradient,
                         #   sequence, leave (below)
    level: 60%           # overrides level and levels for this layer
    shift: 1             # pattern or gradient: places it moves each step
    hold: 2              # steps between moves or changes (default 1)

where (every condition given must hold; `where: all` is every light):
  floor, room, fixture: an ID or a list of IDs
  role: task | general | ambient | accent | decorative, or a list
  mount: ceiling | wall | table | floor | strip, or a list
  beam: omni | down | up | aimed, or a list
  x_min, x_max, y_min, y_max: metres, or an anchor's ID
  above, below: height in metres
  nearest: {to: ANCHOR, count: N}   # the N nearest, among what the rest leaves
  within: {of: ANCHOR, distance: METRES}
  except: another where

order: listed (default: the fixture's physical order) | x | y | z | -x | -y |
  -z | height | ring | {from: ANCHOR}

painting, one per layer:
  colour: NAME            every selected light gets it
  pattern: [A, B, C]      repeated along the order
  gradient: [A, B]        blended along the order, first light to last
  sequence: [A, B]        all lights together, changing in time (needs step)
  leave: true             these lights are not touched, whatever came before

A colour is a palette name, `off`, {hs: [hue 0-360, saturation 0-100]} or
{kelvin: N}. A level is 40 or 40% (per cent), 2/255 (raw brightness), or
`lowest` (the lowest level that holds on each light).
Lights no layer selects are left exactly as they are.
"""

LAYOUT_FORMAT = """\
A layout is a mapping. Distances are metres. Each floor has its own origin;
x runs left to right and y top to bottom on the drawing; z is height above
that floor. IDs are lower-case letters, digits and underscores, and room,
anchor and fixture IDs are unique across the whole home.

version: 1
floors:
  - id: ground
    name: ...                     # optional
    accuracy: 0.1                 # metres positions can be trusted to
    rooms:
      - id: living
        outline: [[0, 0], [5.2, 0], [5.2, 4.1], [0, 4.1]]
        height: 2.6               # ceiling
        area: living_room         # the Home Assistant area ID
        name: ...
    anchors:                      # places scenes aim at
      - {id: sofa, at: [1.4, 3.2], room: living, estimated: false, name: ...}
    fixtures:
      - id: chandelier
        room: living
        shape: ring               # ring | row | grid | single | path
        group: light.chandelier   # the entity that switches all of it
        switch: living_wall       # same name = same wall switch
        role: decorative          # role, mount, beam, quirks here are
        mount: ceiling            #   defaults for the fixture's lights
        beam: omni
        name: ...
        lights:                   # in physical order
          - entity: light.chandelier_1   # or null: no bulb matched yet
            at: [2.95, 2.0, 2.0]         # z may be left out
            label: K1                    # default: fixture/N
            role: decorative             # task|general|ambient|accent|decorative
            mount: ceiling               # ceiling|wall|table|floor|strip
            beam: omni                   # omni|down|up|aimed
            aim: [0, 1]                  # for beam: aimed
            estimated: true              # position not measured
            quirks: {min_brightness: 2, repaint: true}
      - id: tv_strip              # a strip: one entity along a line
        shape: path
        entity: light.tv_strip
        path: [[5.1, 1.4, 0.9], [5.1, 2.6, 0.9]]

With no z, a ceiling light is at its room's height (2.4 if none); wall 1.6,
table 0.7, floor lamp 1.5, strip 0.3. Role defaults to general.
"""
