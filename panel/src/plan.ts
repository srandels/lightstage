// The plan's arithmetic: where things are on screen, and what colour a light
// shows. Pure functions, so they are tested without a browser.

import type { Floor, HassEntity, Spot } from "./types";

/** A rectangle in metres: what part of the floor the plan shows. */
export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MARGIN = 0.7;

/** The smallest rectangle holding everything on a floor, with a margin. */
export function floorBounds(floor: Floor | undefined, spots: Spot[]): View {
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (point: number[] | undefined) => {
    if (point && point.length >= 2) {
      xs.push(point[0]);
      ys.push(point[1]);
    }
  };
  for (const room of floor?.rooms ?? []) (room.outline ?? []).forEach(add);
  for (const anchor of floor?.anchors ?? []) add(anchor.at);
  for (const fixture of floor?.fixtures ?? []) (fixture.path ?? []).forEach(add);
  for (const spot of spots) add(spot.at);
  if (!xs.length) return { x: -2, y: -2, w: 4, h: 4 };
  const x = Math.min(...xs) - MARGIN;
  const y = Math.min(...ys) - MARGIN;
  return {
    x,
    y,
    w: Math.max(...xs) + MARGIN - x,
    h: Math.max(...ys) + MARGIN - y,
  };
}

/**
 * Zoom by `factor` (above 1 is closer) keeping the point under the finger
 * still. Stays between seeing a square metre and four times the floor.
 */
export function zoomAt(
  view: View,
  point: { x: number; y: number },
  factor: number,
  bounds: View,
): View {
  const widest = Math.max(bounds.w, bounds.h) * 4;
  const w = Math.min(Math.max(view.w / factor, 1), widest);
  const scale = w / view.w;
  return {
    x: point.x - (point.x - view.x) * scale,
    y: point.y - (point.y - view.y) * scale,
    w,
    h: view.h * scale,
  };
}

/** Move the view by a distance in metres. */
export function pan(view: View, dx: number, dy: number): View {
  return { ...view, x: view.x - dx, y: view.y - dy };
}

/**
 * A point on screen as a point on the floor, for an SVG that fits its view
 * box inside the element and centres it (`xMidYMid meet`).
 */
export function toFloor(
  view: View,
  box: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number,
): { x: number; y: number; metresPerPixel: number } {
  const metresPerPixel = Math.max(view.w / box.width, view.h / box.height);
  const slackX = (box.width * metresPerPixel - view.w) / 2;
  const slackY = (box.height * metresPerPixel - view.h) / 2;
  return {
    x: view.x - slackX + (clientX - box.left) * metresPerPixel,
    y: view.y - slackY + (clientY - box.top) * metresPerPixel,
    metresPerPixel,
  };
}

/** The 3 of `chandelier/3`: what is written inside a spot, when it fits. */
export function shortLabel(spot: Spot): string | null {
  const prefix = `${spot.fixture}/`;
  if (!spot.label.startsWith(prefix)) return null;
  const rest = spot.label.slice(prefix.length);
  return rest.length <= 3 ? rest : null;
}

/** How a spot is drawn. `fill` null means the light is off or has no bulb. */
export interface Look {
  fill: string | null;
  /** 0 to 1: how strongly the light glows on the plan. */
  glow: number;
  /** Words for the detail card: "on, 40%", "crimson 30%", "no bulb yet". */
  text: string;
  faded?: boolean;
}

function hex(rgb: number[]): string {
  return (
    "#" +
    rgb
      .slice(0, 3)
      .map((part) => Math.round(Math.min(255, Math.max(0, part))).toString(16).padStart(2, "0"))
      .join("")
  );
}

/** What a light is doing now, from its Home Assistant state. */
export function liveLook(spot: Spot, state: HassEntity | undefined): Look {
  if (!spot.entity) return { fill: null, glow: 0, text: "no bulb yet" };
  if (!state) return { fill: null, glow: 0, text: "not in Home Assistant", faded: true };
  if (state.state === "unavailable" || state.state === "unknown") {
    return { fill: null, glow: 0, text: "not answering", faded: true };
  }
  if (state.state !== "on") return { fill: null, glow: 0, text: "off" };
  const brightness =
    typeof state.attributes.brightness === "number" ? state.attributes.brightness : 255;
  const rgb = Array.isArray(state.attributes.rgb_color)
    ? (state.attributes.rgb_color as number[])
    : [255, 214, 140];
  const percent = Math.max(1, Math.round((brightness / 255) * 100));
  return {
    fill: hex(rgb),
    glow: 0.25 + 0.75 * (brightness / 255),
    text: `on, ${percent}%`,
  };
}

/** Black or white, whichever reads on this colour. */
export function inkOn(fill: string): string {
  const value = parseInt(fill.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? "#111111" : "#ffffff";
}

/** The middle of a room's outline, for its name. */
export function centre(outline: number[][]): { x: number; y: number } {
  const n = outline.length || 1;
  return {
    x: outline.reduce((sum, p) => sum + p[0], 0) / n,
    y: outline.reduce((sum, p) => sum + p[1], 0) / n,
  };
}

// ---- Editing ----------------------------------------------------------------

/** Positions are kept to the centimetre. */
export function tidy(value: number): number {
  return Math.round(value * 100) / 100;
}

/** A point moved by a distance, keeping its height if it has one. */
export function shifted(point: number[], dx: number, dy: number): number[] {
  return [tidy(point[0] + dx), tidy(point[1] + dy), ...point.slice(2)];
}

/** Whether a point is inside an outline. */
export function inside(x: number, y: number, outline: number[][]): boolean {
  let within = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) within = !within;
  }
  return within;
}

/** The room a point is in, if any. */
export function roomAt(floor: Floor | undefined, x: number, y: number): string | undefined {
  return (floor?.rooms ?? []).find((room) => room.outline && inside(x, y, room.outline))?.id;
}

/** An ID from a name: `Floor lamp` is `floor_lamp`. */
export function idFrom(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** The middle of some points. */
export function middle(points: number[][]): { x: number; y: number } {
  return centre(points);
}
