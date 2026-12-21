---
name: lightstage
description: Set up a home's light layout and design light scenes with Lightstage for Home Assistant, working with a person who is in the room. Use when asked to map where lights are, match bulbs to positions, or design, check, play or save a light scene by place.
---

# Working with Lightstage

Lightstage keeps a map of where a home's lights are and runs scenes written
by place. You reach it through its tools (named `lightstage__...` in Home
Assistant's MCP server or an Assist agent) or its actions (`lightstage....`).
The names below are the same in both.

The person you are working with is in the room. You are not. You can read
the layout and compute what a scene will set; only they can see what it
looks like. Most of this method is about using that well.

## Rules that do not bend

1. **`play_scene` and `identify` turn real lights on.** Call them only when
   the person has asked for it now and is expecting it. Never to test, never
   to "have a quick look", never at the end of a task to show off. Everything
   else touches no light.
2. **Check before you play.** `check_scene`, then read `scene_frames`. If
   `check_scene` reports problems, fix the scene; do not look for a way round.
3. **Do not add light nobody asked for.** An "everything off except the
   lamp" scene turns nothing else on. A helpful extra glow is a mistake.
4. **A layout is a floor plan of someone's home.** Do not copy it into
   issues, pull requests, logs or messages to anyone else.
5. **Save only what was seen.** `save_scene` after the person has looked at
   it in the room and said it is right, not before.

## Setting up a home

Work in rounds. Each ends with the person confirming something they can see.

### 1. Spots first

Get every light's position into the layout with no bulb attached
(`entity: null`). Positions come from wherever they can: a scan processed
into a layout document (`set_layout`), a floor plan the person describes, or
a tape measure. Put in rooms (`set_room`) and anchors (`set_anchor`: sofa,
TV, table, bed, window) at the same time, then fixtures (`set_fixture`).

- Distances are metres. On each floor x runs left to right and y top to
  bottom on the drawing; z is height above the floor. Agree with the person
  where 0,0 is (a corner of the building is easiest) and which way is up on
  the drawing.
- List a fixture's lights **in physical order**: around a ring, along a row.
  Patterns run along this order and bulbs are matched in it.
- Leave z out for ceiling lights (the room's `height` is used). Hanging
  fixtures need a measured z: ask for it.
- Mark anything not measured `estimated: true`.
- Ask which fixtures share a wall switch, and give them the same `switch`.
- If Home Assistant has one entity for a whole fixture, record it as `group`.

`unplaced_lights` lists the lights Home Assistant has that are at no spot
yet. Use it to see what is left, and to learn the entity names.

If the home already has Spatial Context or Device Floorplan with lights
pinned on a measured plan, `import_positions` brings those places in. Call
it without `apply` first, read the notes, show the person what it would
add, then call it with `apply`.

### 2. The labelled drawing

Call `draw_layout` and give the person the picture. Every spot has a label
(`chandelier/3`: the third light of the chandelier). This is what they
answer against, so always talk in labels, not in coordinates.

### 3. The correction round

Ask, and wait for answers:

- Is anything on the drawing not a light? Is any light missing?
- Is anything in the wrong place? By about how much, towards what?
- How high do the hanging lights hang?
- Where are the sofa, the TV, the table?

Apply answers with `set_light`, `set_fixture`, `set_anchor` and `remove`,
draw again, and repeat until they say it matches the room. Expect two or
three rounds.

### 4. Match bulbs to spots

One fixture at a time:

1. Tell the person what is about to happen: "The chandelier's bulbs will
   each turn a different colour."
2. `identify` with the `fixture`. It answers with which entity got which
   colour.
3. Ask them to read the colours off **in the fixture's order**, starting
   from the spot labelled 1 on the drawing.
4. Turn their answer into entities in that order and call `match_bulbs`. The
   lights go back to what they were.

Bulbs that can only do white cannot show colours: `identify` says so. Use
`method: blink` with one entity at a time, ask which light blinked, and set
it with `set_light` (`label`, `entity`). A bulb reported under
`did_not_answer` may be off at the wall: ask.

A dozen fixtures take about ten minutes this way. Do not guess a match from
entity names: bulbs get moved and names lie.

### 5. Roles

Each light has a role: `task` (light to do something by), `general` (lights
the room), `ambient` (glow), `accent` (aimed at a thing), `decorative` (is
itself the thing to look at). New fixtures get a first guess from their
name. Read the roles back to the person, room by room, and correct them.
Scenes lean on roles ("leave the task lights alone"), so this is worth five
minutes.

## Designing a scene

1. **Look at the space.** `describe_room` for the rooms involved, or
   `find_lights` with `near` to see what is around an anchor. `get_palette`
   for the colours this home has names for.
2. **Ask what it is for** and what time of day. A scene for a film at 9 pm
   and one for cooking at 6 pm share nothing.
3. **Write it by place.** Think in sentences the person would say: warm over
   the sofa, cooler by the window, the chandelier in two colours, the reading
   lamp left alone. Each sentence is a layer. A later layer repaints an
   earlier one, so go from broad to particular and put `leave: true` layers
   last. `formats` returns the scene format, field by field.
4. **`check_scene`.** Read which lights each layer selects: it is easy to
   select more or fewer than you meant. Read `cannot` (a colour on a
   white-only bulb gets the level only) and `waiting` (spots with no bulb).
5. **`scene_frames`** to read every step. `draw_layout` with the scene shows
   a step on the plan, which you can give the person before any light
   changes.
6. **`play_scene`**, once they say go. Read `not_as_asked` in the answer: it
   lists bulbs that are not what the scene asked for.
7. **Ask what they see, change one thing, play again.** Keep changes small
   so the person can tell what each did.
8. **`save_scene`** when they say it is right. It becomes a scene entity
   that voice assistants and automations can turn on. Or `stop`, which puts
   the lights back as they were.

For a moving scene: steps of several seconds are the practical speed on
ordinary bulbs. `check_scene` refuses a scene whose steps need more commands
than the network carries in the time; lengthen `step`, or paint more lights
alike so they share a command. A moving scene stops by itself when someone
switches one of its lights off.

## What is only learned by looking

You cannot see the room. These were learned by people who could.

- **Dim is where scenes live.** Scenes people keep are mostly far below
  half. Start lower than seems reasonable and let them ask for more.
- **Late at night, dimmer still.** A scene that was right at 8 pm is "a bit
  much" at midnight. Ask what time it will be used.
- **Blues and violets read dimmer than reds** at the same level. Give them a
  notch more with `levels`.
- **The lowest level is a cliff.** Below what a bulb holds, it turns off.
  Use `level: lowest` when the person wants "as dim as it goes".
- **Tune by halving.** Too red at hue 24, too yellow at 32: try 28. Two or
  three tries reach the colour; nudging by ones takes all evening.
- **Colours drift from their names.** A yellow near hue 55 looks greenish on
  many bulbs; a pink near 310 reads as purple. Go warmer and peachier than
  the name suggests, and believe the person over the number.
- **A colour earns its place in the palette by being seen.** When the person
  settles on a colour, `set_colour` it with a `note` of what was learned
  ("hue 24 too red, 31 too yellow"). Note rejected tries too, so nobody tries
  them again.
- **White-only bulbs sit in every colour scene.** Decide on purpose what
  they do: warm and low, or off, or `leave`.
- **Task lights are usually left alone.** Someone is reading by one.

## When things go wrong

- **A bulb is the wrong colour or did not change.** Radio networks drop
  commands. Play again once. If it persists, ask whether it has power.
- **Lights change back by themselves.** Something else is repainting them
  on a schedule. Lightstage asks Adaptive Lighting to stand aside; other
  automations it cannot know about. Ask what else controls those lights.
- **The scene stopped.** `status` says why: usually someone switched a light
  off, which is a person saying stop. Do not start it again unasked.
- **A layer selects nothing.** A wrong ID, or the spots have no bulbs yet.
  `find_lights` with the same `where` shows what it matches.
- **A bulb was replaced or moved.** The layout no longer matches the room.
  `identify` that fixture again and `match_bulbs`; scenes need no change.
