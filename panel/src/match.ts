/**
 * Matching bulbs to spots: the part that can be worked out without a screen.
 *
 * The integration shows each bulb in a different colour. A person says which
 * colour each light on the plan is showing. This turns what they said into
 * the list `match_bulbs` wants.
 */

/** One bulb and the colour it is showing. */
export interface Shown {
  colour: string;
  entity: string;
  fill: string;
}

/** Which bulb the person said is at each spot, by the spot's label. */
export type Picks = Record<string, string>;

/**
 * Say that the bulb `entity` is at `label`. A bulb is in one place: saying it
 * is here takes it away from where it was said to be before. A null entity
 * clears the spot.
 */
export function picked(picks: Picks, label: string, entity: string | null): Picks {
  const next: Picks = {};
  for (const [at, bulb] of Object.entries(picks)) {
    if (at !== label && bulb !== entity) next[at] = bulb;
  }
  if (entity) next[label] = entity;
  return next;
}

/** The next spot nobody has spoken for, going round from after `current`. */
export function nextSpot(labels: string[], picks: Picks, current: string | null): string | null {
  const start = current ? labels.indexOf(current) + 1 : 0;
  for (let step = 0; step < labels.length; step++) {
    const label = labels[(start + step) % labels.length];
    if (!(label in picks)) return label;
  }
  return null;
}

/**
 * One bulb for each of a fixture's spots, in the fixture's order. A spot
 * nobody spoke for keeps the bulb it had, unless that bulb was said to be
 * somewhere else; then it is left waiting.
 */
export function matched(
  spots: { label: string; entity: string | null }[],
  picks: Picks,
): (string | null)[] {
  const moved = new Set(Object.values(picks));
  return spots.map((spot) => {
    if (spot.label in picks) return picks[spot.label];
    return spot.entity && !moved.has(spot.entity) ? spot.entity : null;
  });
}

/** A light found in a video: where in the picture, 0 to 1 from the top left. */
export interface SeenLight {
  entity: string;
  x: number;
  y: number;
  sure: number;
}

/** A bulb found in a video, with the number and colour of its dot. */
export interface Dot extends Shown {
  x: number;
  y: number;
}

/**
 * Number the lights a video showed, reading the picture like a page: rows
 * from the top, each from the left. Each gets a colour far from its
 * neighbours', so that a dot in the picture and its button are easy to pair.
 */
export function numbered(seen: SeenLight[]): Dot[] {
  // A row is the lights within a tenth of the picture's height of its first.
  const down = [...seen].sort((a, b) => a.y - b.y);
  const rows: SeenLight[] = [];
  for (let start = 0; start < down.length; ) {
    let end = start;
    while (end < down.length && down[end].y - down[start].y < 0.1) end++;
    rows.push(...down.slice(start, end).sort((a, b) => a.x - b.x));
    start = end;
  }
  return rows.map((light, index) => ({
    entity: light.entity,
    colour: String(index + 1),
    // Steps of the golden angle never land two neighbours on like hues.
    fill: `hsl(${Math.round((index * 137.5) % 360)} 85% 55%)`,
    x: light.x,
    y: light.y,
  }));
}
