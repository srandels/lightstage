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
