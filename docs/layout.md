# The layout file

One document per home: where every light is, in metres. The plan and its
reasons are in [design.md](design.md); the made-up
[example house](../examples/house.layout.yaml) shows one of everything.

```yaml
version: 1
floors:
  - id: ground
    accuracy: 0.1          # metres: how far positions can be trusted
    rooms: [...]
    anchors: [...]
    fixtures: [...]
```

IDs are lower-case letters, digits and underscores. Room, anchor and fixture
IDs are unique across the whole home, because scenes use them without saying
which floor. Each floor has its own origin; x runs left to right and y top
to bottom on the drawing; z is height above that floor.

| Thing | Fields |
|---|---|
| Room | `id`, `outline` (three or more `[x, y]` corners in order around the room, which can be any shape), `height` (ceiling), `area` (the Home Assistant area), `name` |
| Anchor | `id`, `at` (`[x, y]` or `[x, y, z]`), `room`, `estimated`, `name` |
| Fixture | `id`, `room`, `shape` (`ring`, `row`, `grid`, `single`, `path`), `lights`, `group`, `switch`, and `role`, `mount`, `beam`, `quirks` as defaults for its lights, `name` |
| Light | `entity` (or `null`), `at`, `label`, `role`, `mount`, `beam`, `aim`, `estimated`, `quirks` |

- A fixture lists its lights **in physical order**: around a ring, along a
  row.
- `entity: null` is a spot whose bulb has not been matched yet.
- With no z in `at`, a ceiling light is at its room's `height` (2.4 m if the
  room gives none); wall 1.6 m, table 0.7 m, floor lamp 1.5 m, strip 0.3 m.
- With no `label`, a spot is called `fixture/N`, or just the fixture's ID
  when it is the only one.
- `role` is `general`, `mount` is `ceiling` and `beam` is `omni` when nothing
  says otherwise.
- `group` is the entity that switches the whole fixture. `switch` is a name:
  fixtures with the same name share a wall switch.
- `quirks`: `min_brightness` (the lowest level of 255 that holds on this
  light; 2 when nothing says otherwise) and `repaint`.
- A strip is a fixture with `shape: path`, a `path` of points and one
  `entity`. Scenes select it by the middle of its path.
