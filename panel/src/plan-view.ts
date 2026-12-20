// The plan of one floor: rooms, anchors, strips and every light spot, with
// pinch, wheel and drag to move around. It draws what it is given and
// reports taps; it knows nothing about scenes or Home Assistant.

import { LitElement, css, html, nothing, svg } from "lit";
import { property, state } from "lit/decorators.js";
import { centre, floorBounds, inkOn, pan, shortLabel, toFloor, zoomAt } from "./plan";
import type { Look, View } from "./plan";
import type { Floor, Spot } from "./types";

// Drawn in centimetres: text sizes in metres are too small for some browsers.
const K = 100;
// A bulb is drawn at about its real size, but never too small to see or tap,
// and never so big that the bulbs of one fixture run together.
const SMALLEST = 0.11;
const BIGGEST = 0.17;

export class PlanView extends LitElement {
  @property({ attribute: false }) floor?: Floor;
  @property({ attribute: false }) spots: Spot[] = [];
  @property({ attribute: false }) looks: Map<string, Look> = new Map();
  @property() selected: string | null = null;

  @state() private view?: View;

  private pointers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private downLabel: string | null = null;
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
    return floorBounds(this.floor, this.spots);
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

  protected override willUpdate(): void {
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
      const hit = event
        .composedPath()
        .find((node) => node instanceof Element && node.hasAttribute("data-label"));
      this.downLabel = hit ? (hit as Element).getAttribute("data-label") : null;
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
      if (this.moved > 6) this.view = pan(view, dx * scale, dy * scale);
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
    if (this.pointers.size === 0 && this.moved <= 6 && event.type === "pointerup") {
      this.dispatchEvent(
        new CustomEvent("spot-selected", { detail: { label: this.downLabel } }),
      );
    }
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
    const u = this.u;
    return html`
      <svg
        style="--u:${u}"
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
        ${(floor?.rooms ?? []).map((room) => this.room(room))}
        ${(floor?.fixtures ?? []).map((fixture) =>
          fixture.shape === "path" && fixture.path
            ? svg`<polyline class="strip"
                points=${fixture.path.map((p) => `${p[0] * K},${p[1] * K}`).join(" ")} />`
            : nothing,
        )}
        ${(floor?.anchors ?? []).map(
          (anchor) => svg`
            <path class="anchor" d="M${anchor.at[0] * K - 6 * u},${anchor.at[1] * K}h${
              12 * u
            }M${anchor.at[0] * K},${anchor.at[1] * K - 6 * u}v${12 * u}" />
            <text class="anchorname" x=${anchor.at[0] * K + 9 * u} y=${anchor.at[1] * K + 4 * u}>
              ${anchor.id}
            </text>`,
        )}
        ${this.spots.map((spot) => this.halo(spot))}
        ${this.spots.map((spot) => this.spot(spot))}
        ${this.fixtureNames()}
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

  private room(room: NonNullable<Floor["rooms"]>[number]) {
    if (!room.outline?.length) return nothing;
    const middle = centre(room.outline);
    const top = Math.min(...room.outline.map((p) => p[1]));
    return svg`
      <polygon class="room"
        points=${room.outline.map((p) => `${p[0] * K},${p[1] * K}`).join(" ")} />
      <text class="roomname" x=${middle.x * K} y=${top * K + 18 * this.u}>
        ${room.name ?? room.id}
      </text>`;
  }

  private halo(spot: Spot) {
    const look = this.looks.get(spot.label);
    if (!look?.fill || look.glow <= 0) return nothing;
    return svg`<circle class="halo" cx=${spot.at[0] * K} cy=${spot.at[1] * K}
      r=${this.r * (1.7 + 1.1 * look.glow)} fill=${look.fill} />`;
  }

  private spot(spot: Spot) {
    const look = this.looks.get(spot.label);
    const x = spot.at[0] * K;
    const y = spot.at[1] * K;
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
      <g class=${classes} data-label=${spot.label} tabindex="0" role="button"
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
      const x = spots.reduce((sum, s) => sum + s.at[0], 0) / spots.length;
      const y = Math.max(...spots.map((s) => s.at[1]));
      return svg`<text class="label" x=${x * K} y=${y * K + this.r + 13 * this.u}>${id}</text>`;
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
