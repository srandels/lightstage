// The plan of one floor: rooms, anchors, strips and every light spot, with
// pinch, wheel and drag to move around. It draws what it is given and
// reports taps; it knows nothing about scenes or Home Assistant.

import { LitElement, css, html, nothing, svg } from "lit";
import { property, state } from "lit/decorators.js";
import { floorBounds, inkOn, namePoint, pan, shortLabel, toFloor, zoomAt } from "./plan";
import type { Look, View } from "./plan";
import type { Floor, Spot } from "./types";

// Drawn in centimetres: text sizes in metres are too small for some browsers.
const K = 100;
// A bulb is drawn at about its real size, but never too small to see or tap,
// and never so big that the bulbs of one fixture run together.
interface Hit {
  kind: "light" | "anchor" | "fixture" | "vertex" | "edge" | "room" | "picture";
  id: string;
}

const KINDS = ["light", "anchor", "fixture", "vertex", "edge", "room", "picture"] as const;
// Things that are tapped, never dragged.
const FIXED = ["room", "edge"];

/** A plan image, placed: its corner and size in metres. */
export interface Picture {
  href: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
}

const SMALLEST = 0.11;
const BIGGEST = 0.17;

export class PlanView extends LitElement {
  @property({ attribute: false }) floor?: Floor;
  @property({ attribute: false }) spots: Spot[] = [];
  @property({ attribute: false }) looks: Map<string, Look> = new Map();
  @property() selected: string | null = null;
  @property() selectedAnchor: string | null = null;
  /** Whether lights, anchors and fixtures can be dragged. */
  @property({ type: Boolean }) editable = false;
  /** A picture of the floor, drawn under everything. */
  @property({ attribute: false }) picture?: Picture;
  /** Whether the picture can be dragged into place. */
  @property({ type: Boolean }) movePicture = false;
  /** The room whose corners can be dragged. */
  @property() selectedRoom: string | null = null;
  /** The corner of that room that was tapped. */
  @property({ attribute: false }) selectedCorner: number | null = null;
  /** Points being tapped in: a room's corners, or a length to measure. */
  @property({ attribute: false }) sketch: number[][] = [];
  /** Whether every tap is a point for the sketch, and nothing is selected. */
  @property({ type: Boolean }) pointing = false;

  @state() private view?: View;

  private pointers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private down: Hit | null = null;
  /** What is being dragged, and how far, in metres. */
  @state() private drag?: Hit & { dx: number; dy: number };
  private shownFloor?: string;
  @state() private size = { width: 600, height: 400 };
  private observer?: ResizeObserver;
  /** Drawing units to one pixel on screen, so text can keep its size. */
  private u = 1;
  /** A bulb's radius, in drawing units. */
  private r = SMALLEST * K;

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      if (width && height) this.size = { width, height };
    });
    this.observer.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
  }

  private get bounds(): View {
    const picture = this.picture;
    const extra = picture
      ? [
          [picture.x, picture.y],
          [picture.x + picture.w, picture.y + picture.h],
        ]
      : [];
    return floorBounds(this.floor, this.spots, extra);
  }

  /** Show the whole floor. */
  fit(): void {
    this.view = undefined;
  }

  zoom(factor: number): void {
    const view = this.view ?? this.bounds;
    this.view = zoomAt(
      view,
      { x: view.x + view.w / 2, y: view.y + view.h / 2 },
      factor,
      this.bounds,
    );
  }

  /** Put a dragged thing back, when its move was refused. */
  settle(): void {
    this.drag = undefined;
  }

  protected override willUpdate(changed: Map<string, unknown>): void {
    // The layout came back with the move in it (or without): stop offsetting.
    if (changed.has("spots") || changed.has("floor") || changed.has("picture")) {
      this.drag = undefined;
    }
    // While points are tapped in, the view holds still.
    if (this.pointing && !this.view && this.floor?.id === this.shownFloor) {
      this.view = this.bounds;
    }
    // A different floor starts from the whole floor again.
    if (this.floor?.id !== this.shownFloor) {
      this.shownFloor = this.floor?.id;
      this.view = undefined;
    }
  }

  private box(): DOMRect {
    return this.renderRoot.querySelector("svg")!.getBoundingClientRect();
  }

  private onDown = (event: PointerEvent): void => {
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    if (this.pointers.size === 0) {
      this.moved = 0;
      this.down = null;
      for (const node of event.composedPath()) {
        if (!(node instanceof Element)) continue;
        const kind = KINDS.find((k) => node.hasAttribute(`data-${k}`));
        if (kind) {
          this.down = { kind, id: node.getAttribute(`data-${kind}`)! };
          break;
        }
      }
    }
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };

  private onMove = (event: PointerEvent): void => {
    const before = this.pointers.get(event.pointerId);
    if (!before) return;
    const view = this.view ?? this.bounds;
    const box = this.box();
    const here = { x: event.clientX, y: event.clientY };
    const scale = toFloor(view, box, 0, 0).metresPerPixel;
    if (this.pointers.size === 1) {
      const dx = here.x - before.x;
      const dy = here.y - before.y;
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.moved <= 6) {
        // Not yet a drag: it may still be a tap.
      } else if (this.editable && !this.pointing && this.down && !FIXED.includes(this.down.kind)) {
        const drag = this.drag ?? { ...this.down, dx: 0, dy: 0 };
        this.drag = { ...drag, dx: drag.dx + dx * scale, dy: drag.dy + dy * scale };
      } else {
        this.view = pan(view, dx * scale, dy * scale);
      }
    } else if (this.pointers.size === 2) {
      const other = [...this.pointers.entries()].find(([id]) => id !== event.pointerId)![1];
      const was = Math.hypot(before.x - other.x, before.y - other.y);
      const now = Math.hypot(here.x - other.x, here.y - other.y);
      this.moved += 10;
      if (was > 0 && now > 0) {
        const middle = toFloor(view, box, (here.x + other.x) / 2, (here.y + other.y) / 2);
        this.view = zoomAt(view, middle, now / was, this.bounds);
      }
    }
    this.pointers.set(event.pointerId, here);
  };

  private onUp = (event: PointerEvent): void => {
    if (!this.pointers.delete(event.pointerId)) return;
    if (this.pointers.size > 0) return;
    if (this.drag) {
      if (event.type === "pointerup") {
        // The thing stays where it was dropped until the layout comes back.
        const scale = toFloor(this.view ?? this.bounds, this.box(), 0, 0).metresPerPixel;
        this.dispatchEvent(
          new CustomEvent("item-moved", { detail: { ...this.drag, metresPerPixel: scale } }),
        );
      } else {
        this.drag = undefined;
      }
      return;
    }
    if (this.moved > 6 || event.type !== "pointerup") return;
    if (this.pointing) {
      const view = this.view ?? this.bounds;
      const point = toFloor(view, this.box(), event.clientX, event.clientY);
      this.dispatchEvent(new CustomEvent("plan-tapped", { detail: point }));
      return;
    }
    if (this.down?.kind === "edge" || this.down?.kind === "vertex") {
      const name = this.down.kind === "edge" ? "wall-tapped" : "corner-selected";
      this.dispatchEvent(new CustomEvent(name, { detail: { index: Number(this.down.id) } }));
      return;
    }
    if (this.down?.kind === "room" && this.editable) {
      this.dispatchEvent(new CustomEvent("room-selected", { detail: { id: this.down.id } }));
      return;
    }
    if (this.down?.kind === "anchor") {
      this.dispatchEvent(new CustomEvent("anchor-selected", { detail: { id: this.down.id } }));
      return;
    }
    const view = this.view ?? this.bounds;
    const point = toFloor(view, this.box(), event.clientX, event.clientY);
    this.dispatchEvent(
      new CustomEvent("spot-selected", {
        detail: {
          label: this.down?.kind === "light" ? this.down.id : null,
          x: point.x,
          y: point.y,
        },
      }),
    );
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const view = this.view ?? this.bounds;
    const point = toFloor(view, this.box(), event.clientX, event.clientY);
    this.view = zoomAt(view, point, Math.exp(-event.deltaY * 0.0015), this.bounds);
  };

  private onKey = (event: KeyboardEvent, label: string): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.dispatchEvent(new CustomEvent("spot-selected", { detail: { label } }));
    }
  };

  protected override render() {
    const view = this.view ?? this.bounds;
    const floor = this.floor;
    const box = { left: 0, top: 0, ...this.size };
    this.u = toFloor(view, box, 0, 0).metresPerPixel * K;
    this.r = Math.min(Math.max(SMALLEST * K, 8 * this.u), BIGGEST * K);
    return html`
      <svg
        class="${this.editable ? "editable" : ""} ${this.pointing ? "pointing" : ""}"
        style="--u:${this.u}"
        viewBox="${view.x * K} ${view.y * K} ${view.w * K} ${view.h * K}"
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Plan of floor ${floor?.name ?? floor?.id ?? ""}"
        @pointerdown=${this.onDown}
        @pointermove=${this.onMove}
        @pointerup=${this.onUp}
        @pointercancel=${this.onUp}
        @wheel=${this.onWheel}
      >
        ${this.picture
          ? svg`<image
              class="picture ${this.movePicture ? "movable" : ""}"
              data-picture="plan"
              href=${this.picture.href}
              x=${(this.picture.x + (this.drag?.kind === "picture" ? this.drag.dx : 0)) * K}
              y=${(this.picture.y + (this.drag?.kind === "picture" ? this.drag.dy : 0)) * K}
              width=${this.picture.w * K}
              height=${this.picture.h * K}
              opacity=${this.picture.opacity}
              preserveAspectRatio="none"
            />`
          : nothing}
        ${(floor?.rooms ?? []).map((room) => this.room(room))}
        ${(floor?.fixtures ?? []).map((fixture) => this.strip(fixture))}
        ${(floor?.anchors ?? []).map((anchor) => this.anchor(anchor))}
        ${this.spots.map((spot) => this.halo(spot))}
        ${this.spots.map((spot) => this.spot(spot))}
        ${this.fixtureNames()} ${this.corners()} ${this.sketched()}
      </svg>
      <div class="zoom">
        <button @click=${() => this.zoom(1.5)} aria-label="Zoom in" title="Zoom in">+</button>
        <button @click=${() => this.zoom(1 / 1.5)} aria-label="Zoom out" title="Zoom out">
          −
        </button>
        <button @click=${() => this.fit()} aria-label="Show the whole floor" title="Whole floor">
          ⤢
        </button>
      </div>
    `;
  }

  /** Where a spot is drawn: where it is, plus any drag in progress. */
  private place(spot: Spot): { x: number; y: number } {
    const drag = this.drag;
    const moving =
      drag &&
      ((drag.kind === "light" && drag.id === spot.label) ||
        (drag.kind === "fixture" && drag.id === spot.fixture));
    return {
      x: (spot.at[0] + (moving ? drag.dx : 0)) * K,
      y: (spot.at[1] + (moving ? drag.dy : 0)) * K,
    };
  }

  private anchor(anchor: NonNullable<Floor["anchors"]>[number]) {
    const u = this.u;
    const moving = this.drag?.kind === "anchor" && this.drag.id === anchor.id;
    const x = (anchor.at[0] + (moving ? this.drag!.dx : 0)) * K;
    const y = (anchor.at[1] + (moving ? this.drag!.dy : 0)) * K;
    return svg`
      <g class="anchorgroup ${this.selectedAnchor === anchor.id ? "selected" : ""}"
        data-anchor=${anchor.id}>
        <circle class="hit" cx=${x} cy=${y} r=${14 * u} />
        <path class="anchor" d="M${x - 6 * u},${y}h${12 * u}M${x},${y - 6 * u}v${12 * u}" />
        <text class="anchorname" x=${x + 9 * u} y=${y + 4 * u}>${anchor.name ?? anchor.id}</text>
      </g>`;
  }

  private strip(fixture: NonNullable<Floor["fixtures"]>[number]) {
    if (fixture.shape !== "path" || !fixture.path) return nothing;
    const moving =
      this.drag &&
      ((this.drag.kind === "fixture" && this.drag.id === fixture.id) ||
        (this.drag.kind === "light" && this.drag.id === fixture.id));
    const dx = moving ? this.drag!.dx : 0;
    const dy = moving ? this.drag!.dy : 0;
    return svg`<polyline class="strip"
      points=${fixture.path.map((p) => `${(p[0] + dx) * K},${(p[1] + dy) * K}`).join(" ")} />`;
  }

  /** A room's outline, with a corner that is being dragged where it is held. */
  private outline(room: NonNullable<Floor["rooms"]>[number]): number[][] {
    const outline = room.outline ?? [];
    const drag = this.drag;
    if (drag?.kind !== "vertex" || room.id !== this.selectedRoom) return outline;
    return outline.map((p, index) =>
      String(index) === drag.id ? [p[0] + drag.dx, p[1] + drag.dy] : p,
    );
  }

  private room(room: NonNullable<Floor["rooms"]>[number]) {
    const outline = this.outline(room);
    if (!outline.length) return nothing;
    // The name sits inside the room, whatever its shape.
    const middle = namePoint(outline, (18 * this.u) / K);
    const top = Math.min(...outline.map((p) => p[1]));
    const name = room.name ?? room.id;
    const wide = (name.length * 7.6 + 14) * this.u;
    const y = top * K + 18 * this.u;
    return svg`
      <polygon
        class="room ${this.picture ? "over" : ""} ${room.id === this.selectedRoom ? "selected" : ""}"
        points=${outline.map((p) => `${p[0] * K},${p[1] * K}`).join(" ")} />
      <g class="roomlabel" data-room=${room.id}>
        <rect class="hit" x=${middle.x * K - wide / 2} y=${y - 14 * this.u} width=${wide}
          height=${20 * this.u} rx=${4 * this.u} />
        <text class="roomname" x=${middle.x * K} y=${y}>${name}</text>
      </g>`;
  }

  /** Handles on the corners of the selected room. */
  private corners() {
    const room = (this.floor?.rooms ?? []).find((r) => r.id === this.selectedRoom);
    if (!room || !this.editable) return nothing;
    const outline = this.outline(room);
    // A plus in the middle of each wall adds a corner there.
    const walls = this.drag
      ? []
      : outline.map((p, index) => {
          const q = outline[(index + 1) % outline.length];
          const x = ((p[0] + q[0]) / 2) * K;
          const y = ((p[1] + q[1]) / 2) * K;
          const long = Math.hypot(q[0] - p[0], q[1] - p[1]) * K > 56 * this.u;
          return long
            ? svg`<g class="wall" data-edge=${index}>
                <circle class="hit" cx=${x} cy=${y} r=${14 * this.u} />
                <circle class="dot" cx=${x} cy=${y} r=${7 * this.u} />
                <path d="M${x - 3.5 * this.u},${y}h${7 * this.u}M${x},${y - 3.5 * this.u}v${7 * this.u}" />
              </g>`
            : nothing;
        });
    return svg`${walls}${outline.map(
      (p, index) => svg`<g class="corner ${index === this.selectedCorner ? "selected" : ""}"
          data-vertex=${index}>
        <circle class="hit" cx=${p[0] * K} cy=${p[1] * K} r=${16 * this.u} />
        <rect x=${p[0] * K - 5 * this.u} y=${p[1] * K - 5 * this.u}
          width=${10 * this.u} height=${10 * this.u} />
      </g>`,
    )}`;
  }

  /** The points tapped in so far. */
  private sketched() {
    if (!this.sketch.length) return nothing;
    const points = this.sketch.map((p) => `${p[0] * K},${p[1] * K}`).join(" ");
    return svg`
      <polyline class="sketch" points=${points} />
      ${this.sketch.map(
        (p, index) => svg`<circle class="sketchpoint ${index === 0 ? "first" : ""}"
          cx=${p[0] * K} cy=${p[1] * K} r=${(index === 0 ? 7 : 4.5) * this.u} />`,
      )}`;
  }

  private halo(spot: Spot) {
    const look = this.looks.get(spot.label);
    if (!look?.fill || look.glow <= 0) return nothing;
    const at = this.place(spot);
    return svg`<circle class="halo" cx=${at.x} cy=${at.y}
      r=${this.r * (1.7 + 1.1 * look.glow)} fill=${look.fill} />`;
  }

  private spot(spot: Spot) {
    const look = this.looks.get(spot.label);
    const { x, y } = this.place(spot);
    const short = shortLabel(spot);
    const classes = [
      "spot",
      spot.entity ? "" : "waiting",
      spot.estimated ? "estimated" : "",
      look?.fill ? "lit" : "",
      look?.faded ? "faded" : "",
      this.selected === spot.label ? "selected" : "",
    ].join(" ");
    return svg`
      <g class=${classes} data-light=${spot.label} tabindex="0" role="button"
        aria-label="${spot.label}: ${look?.text ?? ""}"
        @keydown=${(event: KeyboardEvent) => this.onKey(event, spot.label)}>
        <circle class="hit" cx=${x} cy=${y}
          r=${Math.max(this.r, Math.min(18 * this.u, 0.175 * K))} />
        ${
          this.selected === spot.label
            ? svg`<circle class="ring" cx=${x} cy=${y} r=${this.r + 4 * this.u} />`
            : nothing
        }
        <circle class="bulb" cx=${x} cy=${y} r=${this.r}
          style=${look?.fill ? `fill:${look.fill}` : ""} />
        ${
          short
            ? svg`<text class="number" x=${x} y=${y + this.r * 0.4}
                style="font-size:${this.r * 1.15}px;${
                  look?.fill ? `fill:${inkOn(look.fill)}` : ""
                }">${short}</text>`
            : spot.label !== spot.fixture
              ? svg`<text class="label" x=${x} y=${y + this.r + 13 * this.u}>${spot.label}</text>`
              : nothing
        }
      </g>`;
  }

  private fixtureNames() {
    const byFixture = new Map<string, Spot[]>();
    for (const spot of this.spots) {
      byFixture.set(spot.fixture, [...(byFixture.get(spot.fixture) ?? []), spot]);
    }
    return [...byFixture.entries()].map(([id, spots]) => {
      const places = spots.map((spot) => this.place(spot));
      const x = places.reduce((sum, p) => sum + p.x, 0) / places.length;
      const y = Math.max(...places.map((p) => p.y)) + this.r + 13 * this.u;
      const wide = (id.length * 6.4 + 12) * this.u;
      // The name is the handle that moves the whole fixture.
      return svg`<g class="fixturename" data-fixture=${id}>
        <rect class="hit" x=${x - wide / 2} y=${y - 13 * this.u} width=${wide}
          height=${19 * this.u} rx=${4 * this.u} />
        <text class="label" x=${x} y=${y}>${id}</text>
      </g>`;
    });
  }

  static override styles = css`
    :host {
      display: block;
      position: relative;
      min-height: 240px;
      background: var(--ls-plan-background, var(--secondary-background-color, #f3f3f0));
      border-radius: 12px;
      overflow: hidden;
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      cursor: grab;
      font-family: inherit;
    }
    .room {
      fill: var(--card-background-color, #fff);
      stroke: var(--primary-text-color, #222);
      stroke-opacity: 0.55;
      stroke-width: 2;
      vector-effect: non-scaling-stroke;
      stroke-linejoin: round;
    }
    .roomname {
      font-size: calc(var(--u) * 13px);
      fill: var(--secondary-text-color, #777);
      text-anchor: middle;
    }
    .anchor {
      stroke: var(--secondary-text-color, #888);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .anchorname {
      font-size: calc(var(--u) * 11px);
      font-style: italic;
      fill: var(--secondary-text-color, #888);
    }
    .strip {
      fill: none;
      stroke: var(--secondary-text-color, #999);
      stroke-opacity: 0.6;
      stroke-width: 6;
      vector-effect: non-scaling-stroke;
      stroke-linecap: round;
    }
    .halo {
      opacity: 0.3;
      pointer-events: none;
    }
    .spot {
      cursor: pointer;
      outline: none;
    }
    .hit {
      fill: transparent;
    }
    .bulb {
      fill: var(--card-background-color, #fff);
      stroke: var(--primary-text-color, #222);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .spot:not(.lit) .bulb {
      fill: var(--secondary-background-color, #e6e6e2);
    }
    .waiting .bulb {
      fill: none;
      stroke: var(--warning-color, #e08a00);
      stroke-width: 2;
    }
    .estimated .bulb {
      stroke-dasharray: 3 2.5;
    }
    .faded {
      opacity: 0.4;
    }
    .ring {
      fill: none;
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 3;
      vector-effect: non-scaling-stroke;
    }
    .spot:focus-visible .bulb {
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 3;
    }
    .number {
      font-weight: 600;
      text-anchor: middle;
      fill: var(--primary-text-color, #111);
      pointer-events: none;
    }
    .label {
      font-size: calc(var(--u) * 11px);
      text-anchor: middle;
      fill: var(--primary-text-color, #111);
      pointer-events: none;
    }
    .picture {
      pointer-events: none;
    }
    .picture.movable {
      pointer-events: all;
      cursor: move;
    }
    .room.over {
      fill-opacity: 0.25;
    }
    .room.selected {
      stroke: var(--primary-color, #03a9f4);
      stroke-opacity: 1;
      stroke-width: 3;
    }
    .roomlabel .hit,
    .fixturename .hit {
      pointer-events: none;
    }
    .editable .roomlabel {
      cursor: pointer;
    }
    .editable .roomlabel .hit {
      pointer-events: all;
    }
    .corner {
      cursor: move;
    }
    .corner rect:not(.hit) {
      fill: var(--card-background-color, #fff);
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 2;
      vector-effect: non-scaling-stroke;
    }
    .corner.selected rect:not(.hit) {
      fill: var(--primary-color, #03a9f4);
    }
    .wall {
      cursor: copy;
    }
    .wall .dot {
      fill: var(--card-background-color, #fff);
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .wall path {
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
      pointer-events: none;
    }
    .sketch {
      fill: none;
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 2.5;
      stroke-dasharray: 6 4;
      vector-effect: non-scaling-stroke;
    }
    .sketchpoint {
      fill: var(--primary-color, #03a9f4);
      stroke: var(--card-background-color, #fff);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
      pointer-events: none;
    }
    .pointing {
      cursor: crosshair;
    }
    .editable .spot,
    .editable .anchorgroup,
    .editable .fixturename {
      cursor: move;
    }
    .editable .fixturename .hit {
      pointer-events: all;
      fill: var(--primary-color, #03a9f4);
      fill-opacity: 0.14;
    }
    .anchorgroup.selected .anchor {
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 3;
    }
    .zoom {
      position: absolute;
      right: 10px;
      bottom: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .zoom button {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color, #111);
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
    }
  `;
}

// After an update the browser can load a newer copy of this file into a page
// that already has the panel. The first definition stays until a refresh.
if (!customElements.get("ls-plan")) customElements.define("ls-plan", PlanView);

declare global {
  interface HTMLElementTagNameMap {
    "ls-plan": PlanView;
  }
}
