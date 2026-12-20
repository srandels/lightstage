# Scene files

A scene is a small YAML document. It never names a bulb: it selects lights
from the [layout](layout.md) by place and character, orders them, and paints
them in layers. Worked examples are in [`examples/scenes`](../examples/scenes).

```yaml
version: 1
name: Evening              # required
description: ...           # optional
icon: mdi:weather-sunset   # optional
step: 20                   # seconds between steps. Leave out for a still scene
fade: 4                    # seconds each change takes (default 2)
lasts: 120                 # minutes a moving scene runs (default 180)
level: 40%                 # level for colours that say nothing else (default 50%)
levels:                    # level by colour, for colours that read dim
  indigo: 45%
layers:                    # in order; a later layer repaints an earlier one
  - where: ...             # which lights
    order: ...             # the order a pattern or gradient runs along
    colour: amber          # what they get: one of the five below
    level: 60%             # overrides `level` and `levels` for this layer
```

Lights that no layer selects are left exactly as they are.

## where

Every condition given must hold. `where: all` selects every light.

| Key | Value | Selects |
|---|---|---|
| `floor`, `room`, `fixture` | an ID, or a list | Lights there |
| `role` | `task`, `general`, `ambient`, `accent`, `decorative`, or a list | By what the light is for |
| `mount` | `ceiling`, `wall`, `table`, `floor`, `strip`, or a list | By how it is mounted |
| `beam` | `omni`, `down`, `up`, `aimed`, or a list | By where its light goes |
| `x_min`, `x_max`, `y_min`, `y_max` | metres, or an anchor's name | On one side of a line on the plan |
| `above`, `below` | metres | By height above the floor |
| `nearest` | `{to: ANCHOR, count: N}` | The N nearest the anchor, among what the rest of the `where` leaves |
| `within` | `{of: ANCHOR, distance: METRES}` | Everything that close to the anchor |
| `except` | another `where` | Not these |

Nearness is measured on the plan, on the anchor's own floor.

## order

| Value | Order |
|---|---|
| `listed` (default) | As the layout lists them: around a ring, along a row |
| `x`, `y`, `z`, `-x`, `-y`, `-z`, `height` | Along an axis; `height` is `z` |
| `ring` | Around the middle of the selected lights |
| `{from: ANCHOR}` | Nearest the anchor first |

## Painting

One of these in each layer:

| Key | What it does |
|---|---|
| `colour: NAME` | Every selected light gets it |
| `pattern: [A, B, C]` | Repeated along the order. `shift: 1` moves it one place each step |
| `gradient: [A, B]` | Blended along the order, first light to last. With `shift` it travels round |
| `sequence: [A, B]` | All the lights together, changing in time |
| `leave: true` | These lights are not touched by the scene, whatever earlier layers said |

`hold: N` makes a pattern, gradient or sequence wait N steps between moves.
Anything that moves needs the scene to have a `step`.

A colour is a name from the home's palette, `off`, or a colour written out:
`{hs: [hue, saturation]}` or `{kelvin: 2700}`. Gradients between two whites
stay white; any other gradient goes the short way round the colour wheel.

## Levels

| Written | Means |
|---|---|
| `40` or `40%` | Per cent of full |
| `2/255` | The raw brightness Home Assistant uses |
| `lowest` | The lowest level that holds, light by light |

For each light the level comes from the layer's `level`, else `levels` for
that colour, else the scene's `level`, else 50%. Blues and violets read
dimmer than reds at the same level: give them a notch more in `levels`.

## What check tells you

Checking a scene touches no light. It reports:

- **problems**: what stops the scene from playing, in words. A scene with
  problems has no frames.
- **waiting**: spots the scene selects that have no bulb matched yet. They
  are skipped.
- **cannot**: what these lights cannot do, and what they get instead: a
  colour on a white-only light, a white outside its range, a level below
  what holds.
- **notes**: such as lights that share a wall switch with lights the scene
  leaves.
- **layers**: which lights each layer selects.
- **cost**: for each network, the most commands a step needs and how long
  they take to send. A moving scene whose step is shorter than that is
  refused.
