// The Lightstage panel. It shows the plan and the scenes, and asks the
// integration for everything: the layout, the checks, the frames, playing.

import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { Api, reason } from "./api";
import { keyed } from "lit/directives/keyed.js";
import {
  idFrom,
  liveLook,
  rescaled,
  roomAt,
  shifted,
  snapCorner,
  tidy,
  withCorner,
  withoutCorner,
} from "./plan";
import type { Look } from "./plan";
import "./plan-view";
import { matched, nextSpot, numbered, picked, type Dot, type Picks, type Shown } from "./match";
import type { Picture, PlanView } from "./plan-view";
import type { Fixture, Hass, Home, LayoutDoc, Preview, Spot, Unplaced } from "./types";

const ROLES = ["task", "general", "ambient", "accent", "decorative"];
const MOUNTS = ["ceiling", "wall", "table", "floor", "strip"];
const BEAMS = ["omni", "down", "up", "aimed"];
const UNDO_STEPS = 30;
const MAX_PICTURE_BYTES = 12 * 1024 * 1024;
// How near a tap must be to a corner to land on it, in pixels on screen.
const REACH = 12;

/** What `identify` says when it shows colours. */
interface Identified {
  colours: Shown[];
  did_not_answer: string[];
  white_only: string[];
  not_shown_yet: string[];
}

/** Finding out which bulb is at which spot of one fixture. */
interface Matching {
  fixture: string;
  /** The bulbs showing a colour now. Empty once only blinking is left. */
  colours: Shown[];
  picks: Picks;
  /** The spot being asked about. */
  current: string | null;
  /** Bulbs still to show a colour, in a later round. */
  later: string[];
  /** Bulbs that cannot show colour: found one at a time, by blinking. */
  whiteOnly: string[];
  /** The bulb that has just blinked, waiting for a tap on the plan. */
  blinked: string | null;
  silent: string[];
  /** From a video: a still of the lights, and each found bulb's dot on it. */
  picture?: string | null;
  dots?: Dot[];
}

/** Filming a fixture's bulbs running the pattern. */
interface Filming {
  fixture: string;
  stage: "ready" | "playing" | "reading";
  startsIn?: number;
  seconds?: number;
}

interface PatternPlayed {
  lights: string[];
  starts_in: number;
  seconds: number;
}

type Naming =
  | { kind: "light"; x: number; y: number }
  | { kind: "anchor"; x: number; y: number }
  | { kind: "room" }
  | { kind: "floor" }
  | { kind: "scale" };

const NEW_SCENE = `version: 1
name: New scene
level: 40%
layers:
  - where: all
    colour: warm_white
`;

// A preview runs faster than the scene: nobody wants to wait eight seconds
// to see the next step.
const PREVIEW_STEP_MS = 1200;

export class LightstagePanel extends LitElement {
  @property({ type: Boolean, reflect: true }) narrow = false;

  @state() private home?: Home;
  @state() private problem?: string;
  @state() private floorId?: string;
  @state() private selected: string | null = null;
  /** The saved scene being looked at, or "" for a new one not saved yet. */
  @state() private sceneId: string | null = null;
  @state() private editing = false;
  @state() private text = "";
  @state() private preview?: Preview;
  @state() private previewProblem?: string;
  @state() private step = 0;
  @state() private running = false;
  @state() private busy = false;
  @state() private toast?: { text: string; bad: boolean };
  /** Whether the layout can be changed: drag, add, describe, remove. */
  @state() private editing_layout = false;
  @state() private selectedAnchor: string | null = null;
  /** What the next tap on the plan adds. */
  @state() private adding: { kind: "light" | "anchor" | "spot"; fixture?: string } | null = null;
  /** Where the tap landed, while the new thing is being named. */
  @state() private naming: Naming | null = null;
  /** Points being tapped in: a room's corners, or two ends of a known length. */
  @state() private drawing: { kind: "room" | "scale"; points: number[][] } | null = null;
  @state() private selectedRoom: string | null = null;
  /** The corner tapped, of which room. */
  @state() private corner: { room: string; index: number } | null = null;
  @state() private matching: Matching | null = null;
  @state() private filming: Filming | null = null;
  @state() private pictureCard = false;
  @state() private movePicture = false;
  /** Floors named here that have no room yet, so are not in the layout. */
  @state() private newFloors: string[] = [];
  /** The plan images fetched so far, by floor. */
  @state() private pictures: Record<string, { key: string; href: string; w: number; h: number }> =
    {};
  @state() private undo: LayoutDoc[] = [];
  @state() private unplaced: Unplaced[] = [];
  private lastOwnEdit = 0;

  private _hass?: Hass;
  private api = new Api(() => this._hass!);
  private unsubscribe?: () => void;
  private started = false;
  private reloadTimer?: number;
  private typingTimer?: number;
  private runTimer?: number;
  private toastTimer?: number;

  set hass(value: Hass) {
    const before = this._hass;
    this._hass = value;
    if (!this.started) {
      this.started = true;
      void this.start();
    }
    // Home Assistant hands over a new object on every state change anywhere.
    // Only the lights on the plan matter here.
    if (!before || this.lightsChanged(before, value)) this.requestUpdate();
  }

  get hass(): Hass | undefined {
    return this._hass;
  }

  private lightsChanged(before: Hass, now: Hass): boolean {
    for (const spot of this.home?.spots ?? []) {
      if (spot.entity && before.states[spot.entity] !== now.states[spot.entity]) return true;
    }
    return false;
  }

  private async start(): Promise<void> {
    await this.load();
    try {
      this.unsubscribe = await this.api.subscribe((what) => this.heard(what));
    } catch (error) {
      this.problem = reason(error);
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener("visibilitychange", this.onVisible);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("visibilitychange", this.onVisible);
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.started = false;
    window.clearInterval(this.runTimer);
  }

  private onVisible = (): void => {
    if (document.visibilityState === "visible" && this.started) void this.load();
  };

  private async load(): Promise<void> {
    try {
      this.home = await this.api.home();
      this.problem = undefined;
      this.newFloors = this.newFloors.filter(
        (id) => !this.home!.layout.floors.some((floor) => floor.id === id),
      );
      const floors = this.floorIds;
      if (!this.floorId || !floors.includes(this.floorId)) this.floorId = floors[0];
      void this.loadPicture();
      if (this.selected && !this.home.spots.some((s) => s.label === this.selected)) {
        this.selected = null;
      }
    } catch (error) {
      this.problem = reason(error);
    }
  }

  /** Something changed, here or by an agent or another person. */
  private heard(what: string): void {
    if (what === "player") {
      void this.api.status().then((status) => {
        if (this.home) this.home = { ...this.home, status };
      });
      return;
    }
    // Somebody else changed the layout: this panel's undo no longer applies.
    if (what === "layout" && performance.now() - this.lastOwnEdit > 2000) this.undo = [];
    window.clearTimeout(this.reloadTimer);
    this.reloadTimer = window.setTimeout(async () => {
      await this.load();
      if (what === "layout" && this.editing_layout) void this.loadUnplaced();
      if (this.sceneId && !this.home?.scenes.some((s) => s.scene_id === this.sceneId)) {
        this.closeScene();
      } else if (this.sceneId !== null) {
        void this.refreshPreview();
      }
    }, 60);
  }

  private say(text: string, bad = false): void {
    this.toast = { text, bad };
    window.clearTimeout(this.toastTimer);
    if (!bad) this.toastTimer = window.setTimeout(() => (this.toast = undefined), 5000);
  }

  // ---- Scenes ---------------------------------------------------------------

  private async openScene(sceneId: string): Promise<void> {
    if (this.sceneId === sceneId && !this.editing) {
      this.closeScene();
      return;
    }
    this.stopRunning();
    this.sceneId = sceneId;
    this.editing = false;
    this.step = 0;
    this.preview = undefined;
    this.previewProblem = undefined;
    try {
      this.text = await this.api.sceneText(sceneId);
    } catch (error) {
      this.say(reason(error), true);
    }
    await this.refreshPreview();
  }

  private newScene(): void {
    this.stopRunning();
    this.sceneId = "";
    this.editing = true;
    this.text = NEW_SCENE;
    this.step = 0;
    void this.refreshPreview();
  }

  private closeScene(): void {
    this.stopRunning();
    this.sceneId = null;
    this.editing = false;
    this.preview = undefined;
    this.previewProblem = undefined;
  }

  /** What to send as the scene: the text being edited, or the saved one. */
  private get sceneToSend(): string {
    return this.editing || this.sceneId === "" ? this.text : (this.sceneId ?? "");
  }

  private async refreshPreview(): Promise<void> {
    const asked = this.sceneToSend;
    try {
      const preview = await this.api.preview(asked);
      if (asked !== this.sceneToSend) return; // an older answer
      this.preview = preview;
      this.previewProblem = undefined;
      if (this.step >= preview.steps.length) this.step = 0;
    } catch (error) {
      if (asked !== this.sceneToSend) return;
      this.preview = undefined;
      this.previewProblem = reason(error);
      this.stopRunning();
    }
  }

  private onType(event: Event): void {
    this.text = (event.target as HTMLTextAreaElement).value;
    window.clearTimeout(this.typingTimer);
    this.typingTimer = window.setTimeout(() => void this.refreshPreview(), 450);
  }

  private toStep(step: number): void {
    const count = this.preview?.steps.length ?? 0;
    if (count) this.step = ((step % count) + count) % count;
  }

  private toggleRunning(): void {
    if (this.running) {
      this.stopRunning();
      return;
    }
    this.running = true;
    this.runTimer = window.setInterval(() => this.toStep(this.step + 1), PREVIEW_STEP_MS);
  }

  private stopRunning(): void {
    this.running = false;
    window.clearInterval(this.runTimer);
  }

  private async act(what: () => Promise<void>): Promise<void> {
    this.busy = true;
    try {
      await what();
    } catch (error) {
      this.say(reason(error), true);
    } finally {
      this.busy = false;
    }
  }

  private play(): Promise<void> {
    return this.act(async () => {
      const result = await this.api.run<{ lights?: string[]; not_as_asked?: string[] }>(
        "play_scene",
        { scene: this.sceneToSend },
      );
      const missed = result.not_as_asked?.length ?? 0;
      this.say(
        missed
          ? `Playing, but ${missed} light${missed === 1 ? " did" : "s did"} not answer.`
          : `Playing ${this.preview?.report.name ?? "the scene"} on the lights.`,
        missed > 0,
      );
    });
  }

  private stop(restore: boolean): Promise<void> {
    return this.act(async () => {
      const result = await this.api.run<{ restored?: string[] }>("stop", { restore });
      const count = result.restored?.length ?? 0;
      this.say(
        restore
          ? `Stopped. ${count} light${count === 1 ? "" : "s"} put back as ${
              count === 1 ? "it was" : "they were"
            }.`
          : "Stopped. The lights are left as they are.",
      );
    });
  }

  private save(): Promise<void> {
    return this.act(async () => {
      const data: Record<string, unknown> = { scene: this.text };
      if (this.sceneId) data.scene_id = this.sceneId;
      const result = await this.api.run<{ scene_id: string }>("save_scene", data);
      this.sceneId = result.scene_id;
      this.editing = false;
      this.say("Saved. It is now a scene anyone in the home can turn on.");
    });
  }

  private deleteScene(): Promise<void> {
    const sceneId = this.sceneId;
    if (!sceneId || !window.confirm(`Delete the scene "${this.preview?.report.name ?? sceneId}"?`)) {
      return Promise.resolve();
    }
    return this.act(async () => {
      await this.api.run("delete_scene", { scene_id: sceneId });
      this.closeScene();
      this.say("Deleted.");
    });
  }

  private async cancelEdit(): Promise<void> {
    if (this.sceneId === "") {
      this.closeScene();
      return;
    }
    this.editing = false;
    if (this.sceneId) {
      this.text = await this.api.sceneText(this.sceneId);
      await this.refreshPreview();
    }
  }

  // ---- Changing the layout --------------------------------------------------

  private get plan(): PlanView | null {
    return this.renderRoot.querySelector("ls-plan");
  }

  private fixture(id: string): Fixture | undefined {
    for (const floor of this.home?.layout.floors ?? []) {
      const found = (floor.fixtures ?? []).find((fixture) => fixture.id === id);
      if (found) return found;
    }
    return undefined;
  }

  private async loadUnplaced(): Promise<void> {
    try {
      this.unplaced = (await this.api.run<{ lights: Unplaced[] }>("unplaced_lights")).lights;
    } catch {
      this.unplaced = [];
    }
  }

  /** Every floor there is: in the layout, with a picture, or just named. */
  private get floorIds(): string[] {
    return [
      ...new Set([
        ...(this.home?.layout.floors ?? []).map((floor) => floor.id),
        ...Object.keys(this.home?.plans ?? {}),
        ...this.newFloors,
      ]),
    ];
  }

  private get floorInLayout(): boolean {
    return !!this.home?.layout.floors.some((floor) => floor.id === this.floorId);
  }

  private showFloor(id: string): void {
    this.floorId = id;
    this.selected = null;
    this.selectedAnchor = null;
    this.selectedRoom = null;
    this.drawing = null;
    this.adding = null;
    void this.loadPicture();
  }

  /** Fetch this floor's plan image, if it has one not fetched yet. */
  private async loadPicture(): Promise<void> {
    const floor = this.floorId;
    const plan = floor ? this.home?.plans[floor] : undefined;
    if (!floor || !plan) return;
    const key = `${plan.version}.${plan.kind}`;
    if (this.pictures[floor]?.key === key) return;
    try {
      const blob = await this.api.planImage(floor, plan.version);
      const bitmap = await createImageBitmap(blob);
      const old = this.pictures[floor];
      if (old) URL.revokeObjectURL(old.href);
      this.pictures = {
        ...this.pictures,
        [floor]: { key, href: URL.createObjectURL(blob), w: bitmap.width, h: bitmap.height },
      };
      bitmap.close();
    } catch (error) {
      this.say(reason(error), true);
    }
  }

  private get picture(): Picture | undefined {
    const plan = this.floorId ? this.home?.plans[this.floorId] : undefined;
    const image = this.floorId ? this.pictures[this.floorId] : undefined;
    if (!plan || !image) return undefined;
    return {
      href: image.href,
      x: plan.x,
      y: plan.y,
      w: image.w * plan.metres_per_pixel,
      h: image.h * plan.metres_per_pixel,
      opacity: plan.opacity,
    };
  }

  private async plan_(what: () => Promise<unknown>): Promise<void> {
    this.busy = true;
    try {
      await what();
    } catch (error) {
      this.say(reason(error), true);
      this.plan?.settle();
    } finally {
      this.busy = false;
      await this.load();
    }
  }

  private onPictureChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file || !this.floorId) return;
    if (file.size > MAX_PICTURE_BYTES) {
      this.say("That picture is too big. The limit is 12 MB.", true);
      return;
    }
    const floor = this.floorId;
    void this.plan_(() => this.api.uploadPlan(floor, file));
  }

  /** Bring in a layout file: its floors replace or join the ones here. */
  private onLayoutChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      this.say("That file is too big to be a layout.", true);
      return;
    }
    void file.text().then(async (layout) => {
      const done = await this.change(async () => {
        await this.api.run("set_layout", { layout, keep_other_floors: true });
      });
      if (done) {
        this.editing_layout = true;
        void this.loadUnplaced();
        this.say("The layout file was brought in. Undo takes it back.");
      }
    });
  }

  private layoutFile(label: string) {
    return html`<label class="file">
      <span class="button">${label}</span>
      <input type="file" accept=".yaml,.yml,.json,text/yaml,application/json" @change=${this.onLayoutChosen} />
    </label>`;
  }

  private removePicture(): void {
    const floor = this.floorId;
    if (!floor || !window.confirm("Remove this floor's plan image? The rooms and lights stay.")) {
      return;
    }
    this.movePicture = false;
    void this.plan_(() => this.api.removePlan(floor));
  }

  private startDrawing(kind: "room" | "scale"): void {
    this.drawing = { kind, points: [] };
    this.adding = null;
    this.naming = null;
    this.selected = null;
    this.selectedAnchor = null;
    this.selectedRoom = null;
    this.movePicture = false;
  }

  private onPointTapped(event: CustomEvent): void {
    const drawing = this.drawing;
    if (!drawing) return;
    const { x, y, metresPerPixel } = event.detail as {
      x: number;
      y: number;
      metresPerPixel: number;
    };
    const reach = REACH * metresPerPixel;
    if (drawing.kind === "scale") {
      const points = [...drawing.points, [x, y]];
      this.drawing = { kind: "scale", points };
      if (points.length === 2) this.naming = { kind: "scale" };
      return;
    }
    const first = drawing.points[0];
    if (drawing.points.length >= 3 && Math.hypot(x - first[0], y - first[1]) <= reach * 1.3) {
      this.naming = { kind: "room" };
      return;
    }
    const floor = this.home!.layout.floors.find((f) => f.id === this.floorId);
    const corners = (floor?.rooms ?? []).flatMap((room) => room.outline ?? []);
    const last = drawing.points[drawing.points.length - 1];
    this.drawing = {
      kind: "room",
      points: [...drawing.points, snapCorner({ x, y }, last, corners, reach)],
    };
  }

  private async saveRoom(event: SubmitEvent, roomId: string): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const room = this.home!.layout.floors
      .flatMap((floor) => floor.rooms ?? [])
      .find((r) => r.id === roomId);
    if (!room) return;
    const data: Record<string, unknown> = {};
    const clear: string[] = [];
    if (text("name") !== (room.name ?? "")) {
      if (text("name")) data.name = text("name");
      else clear.push("name");
    }
    if (text("area") !== (room.area ?? "")) {
      if (text("area")) data.area = text("area");
      else clear.push("area");
    }
    const height = Number(text("height"));
    if (text("height") && Number.isFinite(height) && height !== room.height) data.height = height;
    if (!Object.keys(data).length && !clear.length) {
      this.say("Nothing was changed.");
      return;
    }
    const done = await this.change(async () => {
      await this.api.run("set_room", { room: roomId, ...data, ...(clear.length ? { clear } : {}) });
    });
    if (done) this.say("Saved.");
  }

  /** Add a corner to the selected room, or take its tapped corner away. */
  private reshape(index: number, add: boolean): void {
    const room = this.home!.layout.floors
      .flatMap((floor) => floor.rooms ?? [])
      .find((r) => r.id === this.selectedRoom);
    if (!room?.outline) return;
    const outline = add ? withCorner(room.outline, index) : withoutCorner(room.outline, index);
    void this.change(async () => {
      await this.api.run("set_room", { room: room.id, outline });
    }).then((done) => {
      if (done) this.corner = add ? { room: room.id, index: index + 1 } : null;
    });
  }

  private removeRoom(id: string): void {
    if (!window.confirm(`Remove the room ${id}?`)) return;
    void this.change(async () => {
      await this.api.run("remove", { kind: "room", id });
      this.selectedRoom = null;
    });
  }

  private toggleEditing(): void {
    this.editing_layout = !this.editing_layout;
    this.adding = null;
    this.naming = null;
    this.selectedAnchor = null;
    this.selectedRoom = null;
    this.drawing = null;
    this.pictureCard = false;
    this.movePicture = false;
    if (this.matching) void this.cancelMatch();
    if (this.filming) void this.cancelFilming();
    if (this.editing_layout) void this.loadUnplaced();
  }

  /** Make one change to the layout, which Undo can take back. */
  private async change(steps: () => Promise<void>): Promise<boolean> {
    const before = structuredClone(this.home!.layout);
    this.busy = true;
    this.lastOwnEdit = performance.now();
    try {
      await steps();
      this.undo = [...this.undo.slice(-(UNDO_STEPS - 1)), before];
      return true;
    } catch (error) {
      this.say(reason(error), true);
      this.plan?.settle();
      return false;
    } finally {
      this.lastOwnEdit = performance.now();
      this.busy = false;
      await this.load();
    }
  }

  private async undoLast(): Promise<void> {
    const before = this.undo[this.undo.length - 1];
    if (!before) return;
    this.busy = true;
    this.lastOwnEdit = performance.now();
    try {
      await this.api.run("set_layout", { layout: before });
      this.undo = this.undo.slice(0, -1);
    } catch (error) {
      this.say(reason(error), true);
    } finally {
      this.lastOwnEdit = performance.now();
      this.busy = false;
      await this.load();
    }
  }

  private onMoved(event: CustomEvent): void {
    const { kind, id, dx, dy, metresPerPixel } = event.detail as {
      kind: "light" | "anchor" | "fixture" | "vertex" | "picture";
      id: string;
      dx: number;
      dy: number;
      metresPerPixel: number;
    };
    const floor = this.home!.layout.floors.find((f) => f.id === this.floorId);
    if (kind === "picture") {
      const plan = this.home!.plans[this.floorId ?? ""];
      if (!plan) return;
      void this.plan_(() =>
        this.api.setPlan(this.floorId!, { x: plan.x + dx, y: plan.y + dy }),
      );
      return;
    }
    if (kind === "vertex") {
      const room = (floor?.rooms ?? []).find((r) => r.id === this.selectedRoom);
      const index = Number(id);
      if (!room?.outline?.[index]) return;
      // A corner dropped near another room's corner lands on it.
      const others = (floor?.rooms ?? [])
        .filter((r) => r.id !== room.id)
        .flatMap((r) => r.outline ?? []);
      const moved = snapCorner(
        { x: room.outline[index][0] + dx, y: room.outline[index][1] + dy },
        undefined,
        others,
        REACH * metresPerPixel,
      );
      const outline = room.outline.map((p, i) => (i === index ? moved : p));
      void this.change(async () => {
        await this.api.run("set_room", { room: room.id, outline });
      });
      return;
    }
    void this.change(async () => {
      if (kind === "anchor") {
        const anchor = (floor?.anchors ?? []).find((a) => a.id === id);
        if (!anchor) return;
        const at = shifted(anchor.at, dx, dy);
        const data: Record<string, unknown> = { anchor: id, at };
        const room = roomAt(floor, at[0], at[1]);
        if (room) data.room = room;
        await this.api.run("set_anchor", data);
        return;
      }
      const spot = this.home!.spots.find((s) => s.label === id);
      const fixtureId = kind === "fixture" ? id : spot?.fixture;
      const fixture = fixtureId ? this.fixture(fixtureId) : undefined;
      if (!fixture) return;
      const whole = kind === "fixture" || fixture.shape === "path";
      if (!whole) {
        // One light: found by its place in the fixture, to keep whether it
        // has a height of its own.
        const mine = this.home!.spots.filter((s) => s.fixture === fixture.id);
        const entry = (fixture.lights ?? [])[mine.findIndex((s) => s.label === id)];
        const at = shifted(entry?.at ?? spot!.at, dx, dy);
        await this.api.run("set_light", { label: id, at });
      }
      const data: Record<string, unknown> = { fixture: fixture.id };
      if (whole && fixture.path) data.path = fixture.path.map((p) => shifted(p, dx, dy));
      if (whole && fixture.lights) {
        data.lights = fixture.lights.map((light) =>
          light.at ? { ...light, at: shifted(light.at, dx, dy) } : light,
        );
      }
      // A fixture belongs to the room its lights are in.
      const points = whole
        ? ((data.lights as { at?: number[] }[] | undefined)?.map((l) => l.at ?? []) ??
          (data.path as number[][] | undefined) ??
          [])
        : this.home!.spots
            .filter((s) => s.fixture === fixture.id)
            .map((s) => (s.label === id ? shifted(s.at, dx, dy) : s.at));
      const usable = points.filter((p) => p.length >= 2);
      if (usable.length) {
        const x = usable.reduce((sum, p) => sum + p[0], 0) / usable.length;
        const y = usable.reduce((sum, p) => sum + p[1], 0) / usable.length;
        const room = roomAt(floor, x, y);
        if (room && room !== fixture.room) data.room = room;
      }
      if (Object.keys(data).length > 1) await this.api.run("set_fixture", data);
    });
  }

  private onPlanTap(event: CustomEvent): void {
    const { label, x, y } = event.detail as { label: string | null; x: number; y: number };
    this.selectedAnchor = null;
    if (this.matching) {
      this.onMatchTap(label);
      return;
    }
    if (this.adding && label === null) {
      const adding = this.adding;
      this.adding = null;
      if (adding.kind === "spot") {
        void this.change(async () => {
          await this.api.run("set_light", {
            fixture: adding.fixture,
            at: [tidy(x), tidy(y)],
            estimated: true,
          });
        });
      } else {
        this.naming = { kind: adding.kind, x: tidy(x), y: tidy(y) };
      }
      return;
    }
    this.selected = label;
  }

  // ---- Matching bulbs to spots ----------------------------------------------

  private fixtureSpots(fixture: string): Spot[] {
    return this.home!.spots.filter((spot) => spot.fixture === fixture);
  }

  private bulbName(entity: string): string {
    return (this._hass?.states[entity]?.attributes.friendly_name as string | undefined) ?? entity;
  }

  /** Show colours on a fixture's bulbs, or on exactly `entities`. */
  private async showColours(fixture: string, entities?: string[], keep?: Picks): Promise<void> {
    this.busy = true;
    try {
      const shown = await this.api.run<Identified>(
        "identify",
        entities ? { entities } : { fixture },
      );
      const labels = this.fixtureSpots(fixture).map((spot) => spot.label);
      const before = this.matching?.fixture === fixture ? this.matching : null;
      this.selected = null;
      this.adding = null;
      this.matching = {
        fixture,
        colours: shown.colours,
        picks: keep ?? {},
        current: nextSpot(labels, keep ?? {}, null),
        later: shown.not_shown_yet,
        whiteOnly: [...new Set([...(before?.whiteOnly ?? []), ...shown.white_only])],
        blinked: null,
        silent: shown.did_not_answer,
      };
    } catch (error) {
      this.say(reason(error), true);
    } finally {
      this.busy = false;
    }
  }

  private onMatchTap(label: string | null): void {
    const matching = this.matching;
    if (!matching || !label) return;
    if (matching.blinked) {
      const entity = matching.blinked;
      void this.change(async () => {
        await this.api.run("set_light", { label, entity });
      }).then((done) => {
        if (!done || !this.matching) return;
        const whiteOnly = this.matching.whiteOnly.filter((e) => e !== entity);
        this.matching = { ...this.matching, blinked: null, whiteOnly };
        this.say(`${this.bulbName(entity)} is at ${label}.`);
      });
      return;
    }
    if (this.fixtureSpots(matching.fixture).some((spot) => spot.label === label)) {
      this.matching = { ...matching, current: label };
    }
  }

  private pick(entity: string | null): void {
    const matching = this.matching;
    if (!matching?.current) return;
    const picks = picked(matching.picks, matching.current, entity);
    const labels = this.fixtureSpots(matching.fixture).map((spot) => spot.label);
    this.matching = {
      ...matching,
      picks,
      current: entity ? (nextSpot(labels, picks, matching.current) ?? matching.current) : matching.current,
    };
  }

  /** Save what was said, put the lights back, and go on to what is left. */
  private async saveMatch(): Promise<void> {
    const matching = this.matching;
    if (!matching) return;
    const entities = matched(this.fixtureSpots(matching.fixture), matching.picks);
    const done = await this.change(async () => {
      await this.api.run("match_bulbs", { fixture: matching.fixture, entities });
    });
    if (!done) return;
    if (matching.later.length) {
      this.say(`Saved. ${matching.later.length} more to go.`);
      await this.showColours(matching.fixture, matching.later);
      return;
    }
    this.say("Saved. The lights are back as they were.");
    this.matching = matching.whiteOnly.length
      ? { ...matching, colours: [], picks: {}, current: null, later: [] }
      : null;
  }

  // ---- Matching by filming the lights ------------------------------------------

  private async playPattern(fixture: string): Promise<void> {
    this.busy = true;
    try {
      const played = await this.api.run<PatternPlayed>("camera_pattern", { fixture, delay: 10 });
      this.selected = null;
      this.adding = null;
      this.filming = {
        fixture,
        stage: "playing",
        startsIn: played.starts_in,
        seconds: played.seconds,
      };
    } catch (error) {
      this.say(reason(error), true);
    } finally {
      this.busy = false;
    }
  }

  private onVideoChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    const filming = this.filming;
    if (!file || !filming) return;
    this.filming = { ...filming, stage: "reading" };
    void this.api.readVideo(file).then(
      (reading) => {
        const dots = numbered(reading.seen);
        const labels = this.fixtureSpots(filming.fixture).map((spot) => spot.label);
        this.filming = null;
        this.matching = {
          fixture: filming.fixture,
          colours: dots,
          picks: {},
          current: nextSpot(labels, {}, null),
          later: [],
          // What the video did not show can still be found by blinking.
          whiteOnly: reading.missing,
          blinked: null,
          silent: [],
          picture: reading.picture,
          dots,
        };
        for (const note of reading.notes) this.say(note);
      },
      (error) => {
        this.filming = { ...filming, stage: "playing" };
        this.say(reason(error), true);
      },
    );
  }

  private async cancelFilming(): Promise<void> {
    const playing = this.filming?.stage === "playing" && this.home?.status.playing;
    this.filming = null;
    if (!playing) return;
    try {
      await this.api.run("stop");
    } catch (error) {
      this.say(reason(error), true);
    }
  }

  private filmCard() {
    const filming = this.filming!;
    const count = this.fixtureSpots(filming.fixture).length;
    return html`<div class="card editcard">
      <div class="row">
        <h2>Film the lights: ${filming.fixture}</h2>
        <button class="icon" aria-label="Cancel" @click=${this.cancelFilming}>×</button>
      </div>
      ${filming.stage === "ready"
        ? html`<p class="hint">
              The ${count > 1 ? "bulbs" : "bulb"} of this fixture will all flash together, then
              each go on and off in its own pattern, then go back as they were. A video of that
              tells them apart.
            </p>
            <p class="hint">
              Stand where the camera sees every bulb, and rest the phone on something. If your
              camera can lock its exposure, lock it. Press Start, then film until the lights are
              back as they were.
            </p>
            <div class="buttons">
              <button
                class="primary"
                ?disabled=${this.busy}
                @click=${() => this.playPattern(filming.fixture)}
              >
                Start the pattern
              </button>
            </div>`
        : filming.stage === "playing"
          ? html`<p>
                The pattern starts ${filming.startsIn} seconds after you pressed Start and takes
                ${filming.seconds} seconds. Film now, until the lights are back as they were.
              </p>
              <div class="buttons">
                <label class="file">
                  <span class="button primary">Film the lights</span>
                  <input type="file" accept="video/*" capture="environment" @change=${this.onVideoChosen} />
                </label>
                <label class="file">
                  <span class="button">Choose a video</span>
                  <input type="file" accept="video/*" @change=${this.onVideoChosen} />
                </label>
                <button ?disabled=${this.busy} @click=${() => this.playPattern(filming.fixture)}>
                  Play the pattern again
                </button>
              </div>
              <p class="hint">
                The video goes to your Home Assistant and nowhere else, and is deleted there as
                soon as it has been read.
              </p>`
          : html`<p>Reading the video. This can take a minute.</p>`}
    </div>`;
  }

  private async cancelMatch(): Promise<void> {
    const showing = !!this.matching?.colours.length && !this.matching?.dots;
    this.matching = null;
    if (!showing) return;
    try {
      await this.api.run("stop");
    } catch (error) {
      this.say(reason(error), true);
    }
  }

  private async blink(entity: string, thenAsk: boolean): Promise<void> {
    this.busy = true;
    try {
      await this.api.run("identify", { entities: [entity], method: "blink" });
      if (thenAsk && this.matching) this.matching = { ...this.matching, blinked: entity };
    } catch (error) {
      this.say(reason(error), true);
    } finally {
      this.busy = false;
    }
  }

  private async addNamed(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const naming = this.naming;
    if (!naming) return;
    const name = String(new FormData(event.target as HTMLFormElement).get("name") ?? "").trim();
    if (naming.kind === "scale") {
      const metres = Number(name.replace(",", "."));
      const plan = this.home!.plans[this.floorId ?? ""];
      const points = this.drawing?.points ?? [];
      if (!plan || points.length < 2 || !(metres > 0)) {
        this.say("Give the length in metres, such as 3.5.", true);
        return;
      }
      const placed = rescaled(plan, points[0], points[1], metres);
      this.naming = null;
      this.drawing = null;
      await this.plan_(() => this.api.setPlan(this.floorId!, placed));
      this.plan?.fit();
      return;
    }
    const id = idFrom(name);
    if (naming.kind === "floor") {
      if (!id || this.floorIds.includes(id)) {
        this.say(id ? `There is already a floor called ${id}.` : "Give the floor a name.", true);
        return;
      }
      this.newFloors = [...this.newFloors, id];
      this.naming = null;
      this.editing_layout = true;
      this.showFloor(id);
      return;
    }
    if (naming.kind === "room") {
      const outline = this.drawing?.points ?? [];
      const exists = this.home!.layout.floors.some((f) => (f.rooms ?? []).some((r) => r.id === id));
      if (!id || exists || outline.length < 3) {
        this.say(id ? `There is already a room called ${id}.` : "Give the room a name.", true);
        return;
      }
      const made = await this.change(async () => {
        const data: Record<string, unknown> = { room: id, floor: this.floorId, outline };
        if (name !== id) data.name = name;
        await this.api.run("set_room", data);
      });
      if (made) {
        this.naming = null;
        this.drawing = null;
        this.selectedRoom = id;
      }
      return;
    }
    if (!id) {
      this.say("Give it a name with at least one letter or digit.", true);
      return;
    }
    const floor = this.home!.layout.floors.find((f) => f.id === this.floorId);
    const room = roomAt(floor, naming.x, naming.y);
    const taken =
      naming.kind === "light"
        ? !!this.fixture(id)
        : this.home!.layout.floors.some((f) => (f.anchors ?? []).some((a) => a.id === id));
    if (taken) {
      this.say(`There is already ${naming.kind === "light" ? "a fixture" : "an anchor"} called ${id}.`, true);
      return;
    }
    const done = await this.change(async () => {
      const data: Record<string, unknown> = { floor: this.floorId };
      if (room) data.room = room;
      if (name !== id) data.name = name;
      if (naming.kind === "light") {
        // Placed by a tap, not a tape measure: marked as estimated.
        await this.api.run("set_fixture", {
          ...data,
          fixture: id,
          lights: [{ entity: null, at: [naming.x, naming.y], estimated: true }],
        });
      } else {
        await this.api.run("set_anchor", {
          ...data,
          anchor: id,
          at: [naming.x, naming.y],
          estimated: true,
        });
      }
    });
    if (done) {
      this.naming = null;
      if (naming.kind === "light") this.selected = id;
    }
  }

  private async saveSpot(event: SubmitEvent, spot: Spot): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const fixture = this.fixture(spot.fixture);
    if (!fixture) return;
    const strip = fixture.shape === "path";
    const entity = text("entity") || null;
    const light: Record<string, unknown> = {};
    const whole: Record<string, unknown> = {};
    const clear: string[] = [];
    if (strip) {
      if (entity !== spot.entity) whole.entity = entity;
    } else {
      if (entity !== spot.entity) light.entity = entity;
      if (text("label") && text("label") !== spot.label) light.new_label = text("label");
      const height = Number(text("height"));
      if (text("height") && Number.isFinite(height) && tidy(height) !== spot.at[2]) {
        light.at = [spot.at[0], spot.at[1], tidy(height)];
      }
      const estimated = form.get("estimated") === "on";
      if (estimated !== spot.estimated) light.estimated = estimated;
    }
    for (const name of ["role", "mount", "beam"] as const) {
      if (text(name) && text(name) !== spot[name]) whole[name] = text(name);
    }
    if (text("switch") !== (fixture.switch ?? "")) {
      if (text("switch")) whole.switch = idFrom(text("switch"));
      else clear.push("switch");
    }
    if (!Object.keys(light).length && !Object.keys(whole).length && !clear.length) {
      this.say("Nothing was changed.");
      return;
    }
    const done = await this.change(async () => {
      if (Object.keys(whole).length || clear.length) {
        await this.api.run("set_fixture", {
          fixture: fixture.id,
          ...whole,
          ...(clear.length ? { clear } : {}),
        });
      }
      if (Object.keys(light).length) {
        await this.api.run("set_light", { label: spot.label, ...light });
      }
    });
    if (done) {
      if (typeof light.new_label === "string") this.selected = light.new_label;
      this.say("Saved.");
    }
  }

  private removeSpot(spot: Spot): void {
    const fixture = this.fixture(spot.fixture);
    const last = !fixture?.lights || fixture.lights.length <= 1;
    if (!window.confirm(`Remove ${spot.label} from the layout?`)) return;
    void this.change(async () => {
      await this.api.run(
        "remove",
        last ? { kind: "fixture", id: spot.fixture } : { kind: "light", id: spot.label },
      );
      this.selected = null;
    });
  }

  private removeAnchor(id: string): void {
    if (!window.confirm(`Remove the anchor ${id}? Scenes that aim at it will stop working.`)) return;
    void this.change(async () => {
      await this.api.run("remove", { kind: "anchor", id });
      this.selectedAnchor = null;
    });
  }

  protected override updated(changed: Map<string, unknown>): void {
    // The name is the only thing asked for: put the cursor there.
    if (changed.has("naming") && this.naming) {
      this.renderRoot.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
    }
  }

  // ---- What the plan shows --------------------------------------------------

  private get floorSpots(): Spot[] {
    return (this.home?.spots ?? []).filter((spot) => spot.floor === this.floorId);
  }

  private get previewing(): boolean {
    return this.sceneId !== null && !!this.preview?.steps.length;
  }

  private looks(): Map<string, Look> {
    const looks = new Map<string, Look>();
    const frame = this.previewing ? this.preview!.steps[this.step] : undefined;
    const matching = this.matching;
    const fills = new Map((matching?.colours ?? []).map((shown) => [shown.entity, shown]));
    for (const spot of this.floorSpots) {
      if (matching?.colours.length && spot.fixture === matching.fixture) {
        const shown = fills.get(matching.picks[spot.label] ?? "");
        looks.set(
          spot.label,
          shown
            ? { fill: shown.fill, glow: 0.8, text: shown.colour }
            : { fill: null, glow: 0, faded: true, text: "not said yet" },
        );
        continue;
      }
      if (!frame) {
        looks.set(spot.label, liveLook(spot, spot.entity ? this._hass?.states[spot.entity] : undefined));
        continue;
      }
      const paint = frame[spot.label];
      if (!paint) {
        looks.set(spot.label, {
          fill: null,
          glow: 0,
          faded: true,
          text: spot.entity ? "not set by this scene" : "no bulb yet",
        });
      } else {
        looks.set(spot.label, {
          fill: paint.on ? paint.fill : null,
          glow: paint.on ? 0.7 : 0,
          text: paint.text,
        });
      }
    }
    return looks;
  }

  // ---- Drawing --------------------------------------------------------------

  protected override render() {
    if (this.problem && !this.home) {
      return html`<div class="empty"><h2>Lightstage could not load</h2><p>${this.problem}</p></div>`;
    }
    if (!this.home) return html`<div class="empty"><p>Loading…</p></div>`;
    const floors = this.floorIds;
    const floor = this.home.layout.floors.find((f) => f.id === this.floorId);
    const drawing = this.drawing;
    const looks = this.looks();
    return html`
      <header>
        ${this.narrow
          ? html`<button class="icon" aria-label="Menu" @click=${this.toggleMenu}>☰</button>`
          : nothing}
        <h1>Lightstage</h1>
        ${floors.length > 1 || this.editing_layout
          ? html`<nav aria-label="Floors">
              ${floors.map(
                (id) =>
                  html`<button
                    class="tab ${id === this.floorId ? "on" : ""}"
                    aria-pressed=${id === this.floorId}
                    @click=${() => this.showFloor(id)}
                  >
                    ${this.home!.layout.floors.find((f) => f.id === id)?.name ?? id}
                  </button>`,
              )}
              ${this.editing_layout
                ? html`<button
                    class="tab"
                    aria-label="Add a floor"
                    title="Add a floor"
                    @click=${() => (this.naming = { kind: "floor" })}
                  >
                    +
                  </button>`
                : nothing}
            </nav>`
          : nothing}
        <span class="grow"></span>
        ${this.statusChip()}
        ${floors.length
          ? html`<button
              class="tab ${this.editing_layout ? "on" : ""}"
              aria-pressed=${this.editing_layout}
              @click=${this.toggleEditing}
            >
              ${this.editing_layout ? "Done" : "Edit layout"}
            </button>`
          : nothing}
      </header>
      <main>
        <section class="plan">
          ${floors.length
            ? html`<ls-plan
                  .floor=${floor}
                  .spots=${this.floorSpots}
                  .looks=${looks}
                  .selected=${this.matching ? this.matching.current : this.selected}
                  .selectedAnchor=${this.selectedAnchor}
                  .editable=${this.editing_layout && !this.adding && !this.matching}
                  .picture=${this.picture}
                  .movePicture=${this.movePicture}
                  .selectedRoom=${this.selectedRoom}
                  .selectedCorner=${this.corner?.room === this.selectedRoom
                    ? this.corner!.index
                    : null}
                  @wall-tapped=${(event: CustomEvent) => this.reshape(event.detail.index, true)}
                  @corner-selected=${(event: CustomEvent) => {
                    if (this.selectedRoom) {
                      this.corner = { room: this.selectedRoom, index: event.detail.index };
                    }
                  }}
                  .sketch=${drawing?.points ?? []}
                  .pointing=${!!drawing && !this.naming}
                  @plan-tapped=${this.onPointTapped}
                  @room-selected=${(event: CustomEvent) => {
                    this.selected = null;
                    this.selectedAnchor = null;
                    this.selectedRoom = event.detail.id;
                  }}
                  @spot-selected=${this.onPlanTap}
                  @anchor-selected=${(event: CustomEvent) => {
                    this.selected = null;
                    this.selectedRoom = null;
                    this.selectedAnchor = this.editing_layout ? event.detail.id : null;
                  }}
                  @item-moved=${this.onMoved}
                ></ls-plan>
                ${this.editing_layout ? this.editBar() : nothing}
                <div class="mode ${this.previewing || this.adding || drawing || this.matching ? "preview" : ""}">
                  ${this.matching
                    ? this.matching.blinked
                      ? html`Tap the light that blinked.`
                      : this.matching.dots?.length
                        ? html`Tap a light, then its number in the picture.`
                        : this.matching.colours.length
                        ? html`Tap a light, then the colour it is showing.`
                        : html`Blink a bulb, then tap the light that blinked.`
                    : drawing?.kind === "room"
                    ? drawing.points.length < 3
                      ? html`Tap each corner of the room in turn.`
                      : html`Tap the first corner again, or Finish room, to close it.`
                    : drawing?.kind === "scale"
                      ? html`Tap the two ends of something whose length you know.`
                      : this.movePicture
                        ? html`Drag the picture into place.`
                        : this.adding
                    ? html`Tap the plan where the
                      ${this.adding.kind === "anchor" ? "anchor" : "light"} is.`
                    : this.previewing
                    ? html`Preview of <b>${this.preview!.report.name}</b>${this.preview!.steps
                          .length > 1
                          ? html`, step ${this.step + 1} of ${this.preview!.steps.length}`
                          : nothing}.
                        No light is touched.`
                    : html`The lights as they are now.`}
                </div>
                ${this.editing_layout ? nothing : this.spotCard(looks)}`
            : html`<div class="empty">
                <h2>No layout yet</h2>
                <p>
                  Lightstage needs to know where the lights are. Start a floor to draw its rooms
                  here, over a floor plan picture if you have one. An agent can also set a home up
                  with you through the Lightstage tools.
                </p>
                <p>
                  <button class="primary" @click=${() => (this.naming = { kind: "floor" })}>
                    Start a floor
                  </button>
                </p>
                <p>${this.layoutFile("Bring in a layout file")}</p>
                <p class="hint">
                  A layout file comes from the scan tool, from an agent or from another
                  Lightstage. To try the made-up example house instead, remove Lightstage and
                  add it again with the example house ticked.
                </p>
                ${this.naming?.kind === "floor" ? this.namingCard() : nothing}
              </div>`}
        </section>
        <aside>${this.editing_layout ? this.editCard() : nothing} ${this.scenesCard()}</aside>
      </main>
      ${this.toast
        ? html`<div class="toast ${this.toast.bad ? "bad" : ""}" role="status">
            <span>${this.toast.text}</span>
            <button class="icon" aria-label="Dismiss" @click=${() => (this.toast = undefined)}>
              ×
            </button>
          </div>`
        : nothing}
    `;
  }

  private toggleMenu = (): void => {
    this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
  };

  private statusChip() {
    const status = this.home!.status;
    if (!status.playing) {
      return status.last_stop && status.last_stop !== "it was stopped"
        ? html`<span class="status quiet" title="Why the last scene stopped"
            >Stopped: ${status.last_stop}</span
          >`
        : nothing;
    }
    return html`<span class="status">
      <span class="dot"></span>
      <span class="what"
        >${status.playing}${status.moving ? html` · step ${(status.step ?? 0) + 1}` : nothing}</span
      >
      <button ?disabled=${this.busy} @click=${() => this.stop(true)} title="Stop and put the lights back as they were">
        Stop
      </button>
      <button class="plain" ?disabled=${this.busy} @click=${() => this.stop(false)} title="Stop and leave the lights as the scene set them">
        Keep
      </button>
    </span>`;
  }

  private spotCard(looks: Map<string, Look>) {
    const spot = this.home!.spots.find((s) => s.label === this.selected);
    if (!spot) return nothing;
    const entity = spot.entity ? this._hass?.states[spot.entity] : undefined;
    const name = entity?.attributes.friendly_name as string | undefined;
    const look = looks.get(spot.label);
    return html`<div class="card spotcard">
      <div class="row">
        <h2>${spot.label}</h2>
        <button class="icon" aria-label="Close" @click=${() => (this.selected = null)}>×</button>
      </div>
      <dl>
        <dt>${this.previewing ? "In this step" : "Now"}</dt>
        <dd>${look?.text ?? ""}</dd>
        <dt>Bulb</dt>
        <dd>
          ${spot.entity
            ? html`${name ?? spot.entity}<br /><code>${spot.entity}</code>`
            : html`No bulb matched to this spot yet.`}
        </dd>
        <dt>Where</dt>
        <dd>
          ${spot.room ?? "no room"}, at ${spot.at[0]}, ${spot.at[1]} m, ${spot.at[2]} m
          high${spot.estimated ? html` <em>(estimated, not measured)</em>` : nothing}
        </dd>
        <dt>Kind</dt>
        <dd>${spot.role}, ${spot.mount}, beam ${spot.beam}</dd>
        ${spot.fixture !== spot.label ? html`<dt>Fixture</dt><dd>${spot.fixture}</dd>` : nothing}
        ${spot.switch
          ? html`<dt>Wall switch</dt><dd>${spot.switch}: it loses power when that is off</dd>`
          : nothing}
      </dl>
    </div>`;
  }

  /** In edit mode: the form for whatever is selected, beside the plan. */
  private matchCard() {
    const matching = this.matching!;
    const spots = this.fixtureSpots(matching.fixture);
    const where = new Map(Object.entries(matching.picks).map(([label, entity]) => [entity, label]));
    const short = (label: string) => label.split("/").pop() ?? label;
    const said = Object.keys(matching.picks).length;
    const colours = matching.colours.length > 0;
    return html`<div class="card editcard">
      <div class="row">
        <h2>Which bulb is where: ${matching.fixture}</h2>
        <button class="icon" aria-label="Cancel" @click=${this.cancelMatch}>×</button>
      </div>
      ${matching.dots
        ? html`${matching.picture
              ? html`<div class="still">
                  <img src=${matching.picture} alt="The lights as the video saw them" />
                  ${matching.dots.map(
                    (dot) =>
                      html`<span
                        class="dot"
                        style="left:${dot.x * 100}%;top:${dot.y * 100}%;background:${dot.fill}"
                        >${dot.colour}</span
                      >`,
                  )}
                </div>`
              : nothing}
            <p class="hint">
              ${matching.dots.length
                ? html`The video showed ${matching.dots.length}
                  ${matching.dots.length > 1 ? "bulbs" : "bulb"}, numbered in the picture. For each
                  light on the plan, tap the number it has in the picture.`
                : html`The video showed none of the bulbs.`}
            </p>`
        : nothing}
      ${colours
        ? html`${matching.dots
              ? nothing
              : html`<p class="hint">
                  Each bulb is showing a different colour. Look at the real lights. For each light
                  on the plan, tap the colour it is showing. The colours stay for three minutes.
                </p>`}
            ${this.home!.status.playing || matching.dots
              ? nothing
              : html`<p class="hint">
                  The colours have gone and the lights are back as they were.
                  <button
                    ?disabled=${this.busy}
                    @click=${() =>
                      this.showColours(
                        matching.fixture,
                        matching.colours.map((shown) => shown.entity),
                        matching.picks,
                      )}
                  >
                    Show them again
                  </button>
                </p>`}
            ${matching.current
              ? html`<p><b>${matching.current}</b> is ${matching.dots ? "number" : "showing"}:</p>`
              : html`<p>Tap a light on the plan.</p>`}
            <div class="chips">
              ${matching.colours.map(
                (shown) =>
                  html`<button
                    class="chip ${matching.picks[matching.current ?? ""] === shown.entity ? "on" : ""}"
                    title=${this.bulbName(shown.entity)}
                    ?disabled=${!matching.current}
                    @click=${() => this.pick(shown.entity)}
                  >
                    <span class="swatch" style="background:${shown.fill}"></span>
                    ${shown.colour}${where.has(shown.entity)
                      ? html` <small>at ${short(where.get(shown.entity)!)}</small>`
                      : nothing}
                  </button>`,
              )}
              <button class="chip" ?disabled=${!matching.current} @click=${() => this.pick(null)}>
                None of these
              </button>
            </div>
            <p class="hint">
              ${said} of ${spots.length} lights said.
              ${matching.later.length
                ? html`${matching.later.length} more bulbs take their turn after you save.`
                : nothing}
              ${matching.silent.length
                ? html`${matching.silent.length} did not answer: ${matching.silent
                    .map((entity) => this.bulbName(entity))
                    .join(", ")}.`
                : nothing}
            </p>
            <div class="buttons">
              <button class="primary" ?disabled=${this.busy || !said} @click=${this.saveMatch}>
                Save
              </button>
              <button class="plain" ?disabled=${this.busy} @click=${this.cancelMatch}>
                ${matching.dots ? "Cancel" : "Cancel and put the lights back"}
              </button>
            </div>`
        : nothing}
      ${matching.whiteOnly.length
        ? html`<p class="hint">
              ${colours ? "After saving, these" : "These"}
              ${matching.dots ? "were not seen in the video" : "cannot show colour"}, so they are
              found one at a time: blink one, then tap the light that blinked.
            </p>
            ${matching.whiteOnly.map(
              (entity) =>
                html`<div class="row bulb">
                  <span>${this.bulbName(entity)}${matching.blinked === entity ? " blinked" : ""}</span>
                  <button ?disabled=${this.busy || colours} @click=${() => this.blink(entity, true)}>
                    ${matching.blinked === entity ? "Blink again" : "Blink"}
                  </button>
                </div>`,
            )}`
        : nothing}
      ${colours
        ? nothing
        : html`<div class="buttons">
            <button class="primary" @click=${this.cancelMatch}>Done</button>
          </div>`}
    </div>`;
  }

  private editCard() {
    if (this.filming) return this.filmCard();
    if (this.matching) return this.matchCard();
    if (this.naming) return this.namingCard();
    if (this.selectedRoom) return this.roomForm();
    if (this.selectedAnchor) return this.anchorCard();
    const spot = this.home!.spots.find((s) => s.label === this.selected);
    if (spot) return this.spotForm(spot);
    if (this.pictureCard) return this.pictureForm();
    return html`<div class="card editcard">
      <h2>Editing the layout</h2>
      <p class="hint">
        Drag a light or an anchor to move it. Drag a fixture's name to move all of its lights
        together. Tap a light to describe it, choose its bulb or remove it. Tap a room's name to
        reshape or describe the room.
      </p>
      <p class="hint">
        To find out which bulb is at which light, tap a light and choose Find its bulbs.
      </p>
      <p class="hint">Every change is checked and saved as you make it. Undo takes the last one back.</p>
      <div class="buttons">${this.layoutFile("Bring in a layout file")}</div>
      <p class="hint">
        Its floors replace the floors here that have the same name, and join the others.
      </p>
    </div>`;
  }

  private editBar() {
    const drawing = this.drawing;
    if (this.matching) return nothing;
    if (drawing) {
      return html`<div class="editbar">
        ${drawing.kind === "room"
          ? html`<button
                class="primary"
                ?disabled=${drawing.points.length < 3}
                @click=${() => (this.naming = { kind: "room" })}
              >
                Finish room
              </button>
              <button
                ?disabled=${!drawing.points.length}
                @click=${() =>
                  (this.drawing = { kind: "room", points: drawing.points.slice(0, -1) })}
              >
                Back one corner
              </button>`
          : nothing}
        <button
          @click=${() => {
            this.drawing = null;
            this.naming = null;
          }}
        >
          Cancel
        </button>
      </div>`;
    }
    // Lights and anchors go on a floor that has a room.
    const noFloor = !this.floorInLayout;
    return html`<div class="editbar">
      <button ?disabled=${this.busy || noFloor} @click=${() => (this.adding = { kind: "light" })}>
        Add light
      </button>
      <button ?disabled=${this.busy || noFloor} @click=${() => (this.adding = { kind: "anchor" })}>
        Add anchor
      </button>
      <button ?disabled=${this.busy} @click=${() => this.startDrawing("room")}>Add room</button>
      <button
        class=${this.pictureCard ? "pressed" : ""}
        aria-pressed=${this.pictureCard}
        @click=${() => {
          this.pictureCard = !this.pictureCard;
          this.movePicture = false;
          this.selected = null;
          this.selectedAnchor = null;
          this.selectedRoom = null;
        }}
      >
        Plan image
      </button>
      <button ?disabled=${this.busy || !this.undo.length} @click=${this.undoLast}>Undo</button>
      ${this.adding
        ? html`<button class="plain" @click=${() => (this.adding = null)}>Cancel</button>`
        : nothing}
    </div>`;
  }

  private pictureForm() {
    const plan = this.floorId ? this.home!.plans[this.floorId] : undefined;
    const choose = html`<label class="file">
      <span class="button ${plan ? "" : "primary"}">${plan ? "Replace the picture" : "Choose a picture"}</span>
      <input type="file" accept="image/png,image/jpeg,image/webp" @change=${this.onPictureChosen} />
    </label>`;
    return html`<div class="card editcard">
      <div class="row">
        <h2>Plan image for ${this.floorId}</h2>
        <button class="icon" aria-label="Close" @click=${() => (this.pictureCard = false)}>×</button>
      </div>
      ${plan
        ? html`<p class="hint">
              Draw rooms over it with Add room. One pixel is
              ${(plan.metres_per_pixel * 100).toFixed(2)} cm.
            </p>
            <div class="buttons">
              <button class="primary" @click=${() => this.startDrawing("scale")}>Set the scale</button>
              <button
                class=${this.movePicture ? "pressed" : ""}
                aria-pressed=${this.movePicture}
                @click=${() => (this.movePicture = !this.movePicture)}
              >
                ${this.movePicture ? "Done moving" : "Move the picture"}
              </button>
            </div>
            <label>
              How strongly it shows
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                .value=${String(plan.opacity)}
                @change=${(event: Event) =>
                  this.plan_(() =>
                    this.api.setPlan(this.floorId!, {
                      opacity: Number((event.target as HTMLInputElement).value),
                    }),
                  )}
              />
            </label>
            <div class="buttons">
              ${choose}
              <button class="plain" ?disabled=${this.busy} @click=${this.removePicture}>
                Remove the picture
              </button>
            </div>`
        : html`<p class="hint">
              A floor plan, or a top-down picture from a scan, to draw rooms over. PNG, JPEG or
              WebP, up to 12 MB.
            </p>
            <div class="buttons">${choose}</div>`}
      <p class="hint">
        The picture stays in Home Assistant and only administrators can see it. It is deleted if
        Lightstage is removed.
      </p>
    </div>`;
  }

  private roomForm() {
    const id = this.selectedRoom!;
    const room = this.home!.layout.floors.flatMap((floor) => floor.rooms ?? []).find((r) => r.id === id);
    if (!room) return nothing;
    const areas = Object.values(this._hass?.areas ?? {}).sort((a, b) => a.name.localeCompare(b.name));
    return keyed(
      `${id}|${this.undo.length}`,
      html`<form class="card editcard" @submit=${(event: SubmitEvent) => this.saveRoom(event, id)}>
        <div class="row">
          <h2>Room: ${room.name ?? room.id}</h2>
          <button type="button" class="icon" aria-label="Close" @click=${() => (this.selectedRoom = null)}>
            ×
          </button>
        </div>
        <p class="hint">
          A room can be any shape. Drag a corner to move it, tap the plus on a wall to add a
          corner there, or tap a corner to take it away. <code>${room.id}</code>
        </p>
        ${this.corner?.room === id && (room.outline?.length ?? 0) > 3
          ? html`<div class="buttons">
              <button type="button" ?disabled=${this.busy} @click=${() => this.reshape(this.corner!.index, false)}>
                Remove this corner
              </button>
            </div>`
          : nothing}
        <div class="pair">
          <label>Name <input name="name" value=${room.name ?? ""} placeholder=${room.id} autocomplete="off" /></label>
          <label>
            Ceiling, m
            <input name="height" type="number" step="0.01" min="0.5" max="20" value=${room.height ?? ""} placeholder="2.4" />
          </label>
        </div>
        <label>
          Home Assistant area
          <select name="area">
            <option value="">None</option>
            ${room.area && !areas.some((a) => a.area_id === room.area)
              ? html`<option value=${room.area} selected>${room.area}</option>`
              : nothing}
            ${areas.map(
              (area) =>
                html`<option value=${area.area_id} ?selected=${area.area_id === room.area}>
                  ${area.name}
                </option>`,
            )}
          </select>
        </label>
        <p class="hint">With an area, identifying bulbs can offer the lights in it that are not placed yet.</p>
        <div class="buttons">
          <button class="primary" ?disabled=${this.busy}>Save</button>
          <button type="button" class="plain" ?disabled=${this.busy} @click=${() => this.removeRoom(id)}>
            Remove
          </button>
        </div>
      </form>`,
    );
  }

  private namingCard() {
    const naming = this.naming!;
    const words = {
      light: { title: "New light", ask: "What is it called?", example: "Floor lamp" },
      anchor: { title: "New anchor", ask: "What is it called?", example: "Armchair" },
      room: { title: "New room", ask: "What is the room called?", example: "Kitchen" },
      floor: { title: "New floor", ask: "A short name for the floor", example: "ground" },
      scale: { title: "Set the scale", ask: "How long is that, in metres?", example: "3.5" },
    }[naming.kind];
    const cancel = (): void => {
      this.naming = null;
      if (naming.kind === "scale") this.drawing = null;
    };
    return html`<form class="card editcard" @submit=${this.addNamed}>
      <div class="row">
        <h2>${words.title}</h2>
        <button type="button" class="icon" aria-label="Cancel" @click=${cancel}>×</button>
      </div>
      <label>
        ${words.ask}
        <input
          name="name"
          required
          autocomplete="off"
          inputmode=${naming.kind === "scale" ? "decimal" : "text"}
          placeholder=${words.example}
        />
      </label>
      <p class="hint">
        ${naming.kind === "light"
          ? html`At ${naming.x}, ${naming.y} m, marked as estimated. It has no bulb yet: choose
              one after adding it.`
          : naming.kind === "anchor"
            ? html`At ${naming.x}, ${naming.y} m, marked as estimated. Scenes can aim at an
                anchor: nearest to it, away from it.`
            : naming.kind === "room"
              ? html`${this.drawing?.points.length ?? 0} corners. Its ceiling height and Home
                  Assistant area can be set afterwards.`
              : naming.kind === "floor"
                ? html`The floor is kept once it has its first room.`
                : html`The picture is resized so that the two points are this far apart. The
                    first point stays where it is.`}
      </p>
      <div class="buttons">
        <button class="primary" ?disabled=${this.busy}>
          ${naming.kind === "scale" ? "Set" : "Add"}
        </button>
      </div>
    </form>`;
  }

  private anchorCard() {
    const id = this.selectedAnchor!;
    const anchor = this.home!.layout.floors
      .flatMap((floor) => floor.anchors ?? [])
      .find((a) => a.id === id);
    if (!anchor) return nothing;
    return html`<div class="card editcard">
      <div class="row">
        <h2>Anchor: ${anchor.name ?? anchor.id}</h2>
        <button class="icon" aria-label="Close" @click=${() => (this.selectedAnchor = null)}>×</button>
      </div>
      <p class="hint">
        <code>${anchor.id}</code>, at ${anchor.at[0]}, ${anchor.at[1]} m${anchor.room
          ? html`, in ${anchor.room}`
          : nothing}. Drag it to move it.
      </p>
      <div class="buttons">
        <button ?disabled=${this.busy} @click=${() => this.removeAnchor(id)}>Remove</button>
      </div>
    </div>`;
  }

  private spotForm(spot: Spot) {
    const fixture = this.fixture(spot.fixture);
    const strip = fixture?.shape === "path";
    const count = fixture?.lights?.length ?? 1;
    const name = (entity: string) =>
      (this._hass?.states[entity]?.attributes.friendly_name as string | undefined) ?? entity;
    const options = (values: string[], current: string) =>
      values.map((value) => html`<option ?selected=${value === current}>${value}</option>`);
    // A new form for each spot and each layout, so nothing typed for one
    // spot is ever left showing for another.
    return keyed(
      `${spot.label}|${this.undo.length}|${spot.entity}`,
      html`<form class="card editcard" @submit=${(event: SubmitEvent) => this.saveSpot(event, spot)}>
        <div class="row">
          <h2>${spot.label}</h2>
          <button type="button" class="icon" aria-label="Close" @click=${() => (this.selected = null)}>
            ×
          </button>
        </div>
        <label>
          Bulb
          <select name="entity">
            <option value="">No bulb yet</option>
            ${spot.entity
              ? html`<option value=${spot.entity} selected>${name(spot.entity)}</option>`
              : nothing}
            ${this.unplaced
              .filter((light) => !light.is_group)
              .map(
                (light) =>
                  html`<option value=${light.entity}>
                    ${light.name}${light.area ? ` (${light.area})` : ""}
                  </option>`,
              )}
          </select>
        </label>
        <div class="buttons">
          <button type="button" ?disabled=${this.busy} @click=${() => this.showColours(spot.fixture)}>
            ${count > 1 ? "Find its bulbs by colour" : "Find its bulb by colour"}
          </button>
          ${count > 1
            ? html`<button
                type="button"
                ?disabled=${this.busy}
                @click=${() => {
                  this.selected = null;
                  this.filming = { fixture: spot.fixture, stage: "ready" };
                }}
              >
                Find its bulbs with a camera
              </button>`
            : nothing}
          <button
            type="button"
            ?disabled=${this.busy}
            @click=${(event: Event) => {
              const form = (event.target as HTMLElement).closest("form")!;
              const entity = String(new FormData(form).get("entity") ?? "");
              if (entity) void this.blink(entity, false);
              else this.say("Choose a bulb to blink first.", true);
            }}
          >
            Blink this bulb
          </button>
        </div>
        <p class="hint">Both turn lights on for a moment, then put them back as they were.</p>
        ${strip
          ? nothing
          : html`<div class="pair">
                <label>
                  Label
                  <input name="label" value=${spot.label} autocomplete="off" />
                </label>
                <label>
                  Height, m
                  <input name="height" type="number" step="0.01" min="0" max="20" value=${spot.at[2]} />
                </label>
              </div>
              <label class="check">
                <input name="estimated" type="checkbox" ?checked=${spot.estimated} />
                Position is estimated, not measured
              </label>`}
        <fieldset>
          <legend>${count > 1 ? `All ${count} lights of ${spot.fixture}` : "Kind of light"}</legend>
          <div class="pair">
            <label>Role <select name="role">${options(ROLES, spot.role)}</select></label>
            <label>Mount <select name="mount">${options(MOUNTS, spot.mount)}</select></label>
            <label>Beam <select name="beam">${options(BEAMS, spot.beam)}</select></label>
          </div>
          <label>
            Wall switch that cuts its power
            <input name="switch" value=${fixture?.switch ?? ""} autocomplete="off" placeholder="none" />
          </label>
        </fieldset>
        <div class="buttons">
          <button class="primary" ?disabled=${this.busy}>Save</button>
          ${strip
            ? nothing
            : html`<button
                type="button"
                ?disabled=${this.busy}
                @click=${() => (this.adding = { kind: "spot", fixture: spot.fixture })}
              >
                Add a light to ${spot.fixture}
              </button>`}
          <button type="button" class="plain" ?disabled=${this.busy} @click=${() => this.removeSpot(spot)}>
            Remove
          </button>
        </div>
      </form>`,
    );
  }

  private scenesCard() {
    const scenes = this.home!.scenes;
    return html`<div class="card">
      <div class="row">
        <h2>Scenes</h2>
        <button ?disabled=${this.sceneId === ""} @click=${this.newScene}>New</button>
      </div>
      ${scenes.length
        ? html`<ul class="scenes">
            ${scenes.map(
              (scene) =>
                html`<li>
                  <button
                    class="scene ${scene.scene_id === this.sceneId ? "on" : ""}"
                    aria-pressed=${scene.scene_id === this.sceneId}
                    @click=${() => this.openScene(scene.scene_id)}
                  >
                    <span class="name">${scene.name}</span>
                    ${scene.moves ? html`<span class="tag">moves</span>` : nothing}
                    ${scene.description ? html`<span class="about">${scene.description}</span>` : nothing}
                  </button>
                </li>`,
            )}
          </ul>`
        : html`<p class="hint">No scenes saved yet.</p>`}
      ${this.sceneId !== null ? this.sceneDetail() : nothing}
    </div>`;
  }

  private sceneDetail() {
    const report = this.preview?.report;
    const count = this.preview?.steps.length ?? 0;
    const cost = Object.entries(report?.cost ?? {});
    return html`<div class="detail">
      ${this.previewProblem ? html`<p class="bad">${this.previewProblem}</p>` : nothing}
      ${report
        ? html`
            <p class=${report.ok ? "good" : "bad"}>
              ${report.ok
                ? html`Ready: ${report.lights} light${report.lights === 1 ? "" : "s"}${report.moves
                      ? html`, ${report.steps} steps of ${report.step_seconds} s`
                      : nothing}.`
                : html`This scene cannot play yet.`}
            </p>
            ${this.list("", report.problems, "bad")}
            ${this.list("", report.notes)}
            ${report.waiting.length
              ? html`<p class="hint">Waiting for a bulb: ${report.waiting.join(", ")}.</p>`
              : nothing}
            ${this.list("These lights cannot do what was asked:", report.cannot)}
            ${cost.map(
              ([network, c]) =>
                html`<p class="hint ${c.fits ? "" : "bad"}">
                  ${c.commands} command${c.commands === 1 ? "" : "s"} a step${cost.length > 1
                    ? html` on ${network}`
                    : nothing};
                  the network takes ${c.commands_per_second} a second.
                </p>`,
            )}
          `
        : nothing}
      ${count > 1
        ? html`<div class="steps">
            <button class="icon" aria-label="Previous step" @click=${() => this.toStep(this.step - 1)}>
              ‹
            </button>
            <input
              type="range"
              min="0"
              max=${count - 1}
              .value=${String(this.step)}
              aria-label="Step"
              @input=${(event: Event) => this.toStep(Number((event.target as HTMLInputElement).value))}
            />
            <button class="icon" aria-label="Next step" @click=${() => this.toStep(this.step + 1)}>
              ›
            </button>
            <button @click=${this.toggleRunning}>${this.running ? "Pause" : "Run preview"}</button>
          </div>`
        : nothing}
      ${this.editing
        ? html`<textarea
              spellcheck="false"
              aria-label="The scene, as text"
              .value=${this.text}
              @input=${this.onType}
            ></textarea>
            <div class="buttons">
              <button class="primary" ?disabled=${this.busy || !report?.ok} @click=${this.save}>
                Save
              </button>
              <button ?disabled=${this.busy || !report?.ok} @click=${this.play}>Try on the lights</button>
              <button class="plain" @click=${this.cancelEdit}>Cancel</button>
            </div>`
        : html`<div class="buttons">
            <button class="primary" ?disabled=${this.busy || !report?.ok} @click=${this.play}>
              Play on the lights
            </button>
            <button @click=${() => (this.editing = true)}>Edit as text</button>
            <button class="plain" ?disabled=${this.busy} @click=${this.deleteScene}>Delete</button>
            <button class="plain" @click=${() => this.closeScene()}>Close</button>
          </div>`}
    </div>`;
  }

  private list(heading: string, lines: string[], kind = "") {
    if (!lines.length) return nothing;
    return html`${heading ? html`<p class="hint">${heading}</p>` : nothing}
      <ul class="lines ${kind}">
        ${lines.map((line) => html`<li>${line}</li>`)}
      </ul>`;
  }

  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100vh;
      height: 100dvh;
      box-sizing: border-box;
      background: var(--primary-background-color, #fafafa);
      color: var(--primary-text-color, #212121);
      font-family: var(--ha-font-family-body, system-ui, sans-serif);
      font-size: 14px;
      line-height: 1.45;
    }
    header {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 0 16px;
      background: var(--app-header-background-color, var(--primary-color, #03a9f4));
      color: var(--app-header-text-color, #fff);
      flex-wrap: wrap;
    }
    h1 {
      font-size: 20px;
      font-weight: 400;
      margin: 0;
    }
    h2 {
      font-size: 16px;
      font-weight: 500;
      margin: 0;
    }
    .grow {
      flex: 1;
    }
    nav {
      display: flex;
      gap: 4px;
    }
    button {
      font: inherit;
      color: inherit;
      background: transparent;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 8px;
      padding: 6px 12px;
      min-height: 36px;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button.primary {
      background: var(--primary-color, #03a9f4);
      border-color: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
    }
    button.plain {
      border-color: transparent;
      color: var(--secondary-text-color, #666);
    }
    button.icon {
      border: none;
      min-width: 36px;
      padding: 0;
      font-size: 22px;
      line-height: 1;
    }
    header button {
      border-color: transparent;
    }
    .tab.on {
      background: rgba(255, 255, 255, 0.22);
    }
    .status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 4px 4px 4px 12px;
      border-radius: 20px;
      background: rgba(0, 0, 0, 0.2);
    }
    .status.quiet {
      background: none;
      opacity: 0.85;
      font-size: 13px;
      padding: 0;
    }
    .status button {
      background: rgba(255, 255, 255, 0.92);
      color: #111;
      border-radius: 16px;
      min-height: 30px;
      padding: 2px 12px;
    }
    .status button.plain {
      background: none;
      color: inherit;
    }
    .dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #7dffa0;
      animation: pulse 1.6s ease-in-out infinite;
    }
    @keyframes pulse {
      50% {
        opacity: 0.35;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .dot {
        animation: none;
      }
    }
    main {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 360px;
      gap: 16px;
      padding: 16px;
    }
    .plan {
      position: relative;
      min-height: 0;
      display: flex;
    }
    ls-plan {
      flex: 1;
    }
    .mode {
      position: absolute;
      left: 10px;
      top: 10px;
      max-width: calc(100% - 20px);
      padding: 4px 10px;
      border-radius: 14px;
      font-size: 13px;
      background: var(--card-background-color, #fff);
      border: 1px solid var(--divider-color, #ccc);
      pointer-events: none;
    }
    .mode.preview {
      border-color: var(--primary-color, #03a9f4);
    }
    aside {
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .card {
      background: var(--card-background-color, #fff);
      border-radius: 12px;
      border: 1px solid var(--divider-color, #e0e0e0);
      padding: 14px 16px;
    }
    .spotcard {
      position: absolute;
      left: 10px;
      bottom: 10px;
      width: min(340px, calc(100% - 76px));
      max-height: 60%;
      overflow-y: auto;
      box-sizing: border-box;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
      font-size: 13px;
    }
    .editcard {
      border-color: var(--primary-color, #03a9f4);
      text-align: left;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 8px 0;
    }
    button.chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      border-radius: 22px;
      padding: 6px 14px 6px 8px;
    }
    button.chip.on {
      border-color: var(--primary-color, #03a9f4);
      box-shadow: inset 0 0 0 1px var(--primary-color, #03a9f4);
    }
    button.chip small {
      color: var(--secondary-text-color, #727272);
    }
    .swatch {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      border: 1px solid var(--divider-color, #ccc);
      flex: none;
    }
    .row.bulb {
      margin: 6px 0;
      gap: 8px;
    }
    button.pressed {
      border-color: var(--primary-color, #03a9f4);
      box-shadow: inset 0 0 0 1px var(--primary-color, #03a9f4);
    }
    .still {
      position: relative;
      margin: 8px 0;
      line-height: 0;
    }
    .still img {
      width: 100%;
      border-radius: 8px;
    }
    .dot {
      position: absolute;
      transform: translate(-50%, -50%);
      min-width: 22px;
      height: 22px;
      border-radius: 11px;
      border: 2px solid #000;
      box-sizing: border-box;
      color: #000;
      font: 700 12px/18px sans-serif;
      text-align: center;
    }
    label.file {
      display: inline-flex;
      width: auto;
      flex: none;
      margin: 0;
      cursor: pointer;
    }
    label.file input {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
    }
    .button {
      display: inline-flex;
      align-items: center;
      font-size: 14px;
      color: var(--primary-text-color, #212121);
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 8px;
      padding: 6px 12px;
      min-height: 36px;
      box-sizing: border-box;
    }
    .button.primary {
      background: var(--primary-color, #03a9f4);
      border-color: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
    }
    label.file:focus-within .button {
      outline: 2px solid var(--primary-color, #03a9f4);
      outline-offset: 2px;
    }
    input[type="range"] {
      accent-color: var(--primary-color, #03a9f4);
    }
    .editcard h2 {
      margin-bottom: 6px;
    }
    .editcard p {
      margin: 0 0 6px;
    }
    .editbar {
      position: absolute;
      left: 10px;
      top: 46px;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      max-width: calc(100% - 20px);
    }
    .editbar button {
      background: var(--card-background-color, #fff);
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin: 6px 0;
      color: var(--secondary-text-color, #666);
      font-size: 12px;
      flex: 1;
      min-width: 0;
    }
    label.check {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      font-size: 13px;
    }
    input:not([type="range"]):not([type="checkbox"]),
    select {
      font: inherit;
      font-size: 14px;
      color: var(--primary-text-color, #212121);
      background: var(--secondary-background-color, #f5f5f5);
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 6px;
      padding: 6px 8px;
      min-height: 34px;
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
    }
    .pair {
      display: flex;
      gap: 8px;
    }
    fieldset {
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 8px;
      margin: 8px 0 0;
      padding: 4px 10px 8px;
      min-width: 0;
    }
    legend {
      font-size: 12px;
      color: var(--secondary-text-color, #666);
      padding: 0 4px;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 12px;
      margin: 0;
    }
    dt {
      color: var(--secondary-text-color, #666);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    code {
      font-size: 12px;
      color: var(--secondary-text-color, #666);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .scenes {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .scene {
      width: 100%;
      text-align: left;
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 2px 8px;
      padding: 8px 12px;
    }
    .scene.on {
      border-color: var(--primary-color, #03a9f4);
      box-shadow: inset 0 0 0 1px var(--primary-color, #03a9f4);
    }
    .name {
      font-weight: 500;
    }
    .tag {
      font-size: 11px;
      padding: 0 6px;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #ccc);
      color: var(--secondary-text-color, #666);
    }
    .about {
      flex-basis: 100%;
      font-size: 13px;
      color: var(--secondary-text-color, #666);
    }
    .detail {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--divider-color, #e0e0e0);
    }
    .detail p {
      margin: 0 0 6px;
    }
    .hint {
      color: var(--secondary-text-color, #666);
      font-size: 13px;
    }
    .good {
      color: var(--success-color, #2e7d32);
      font-weight: 500;
    }
    .bad {
      color: var(--error-color, #c62828);
    }
    .lines {
      list-style: disc;
      padding-left: 18px;
      margin-bottom: 6px;
      font-size: 13px;
    }
    .steps {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 10px 0;
    }
    .steps input {
      flex: 1;
      min-width: 0;
      accent-color: var(--primary-color, #03a9f4);
    }
    textarea {
      width: 100%;
      min-height: 220px;
      box-sizing: border-box;
      margin-top: 8px;
      padding: 8px;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--secondary-background-color, #f5f5f5);
      color: inherit;
      font: 13px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
      resize: vertical;
      tab-size: 2;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 10px;
    }
    .empty {
      margin: auto;
      max-width: 440px;
      padding: 24px;
      text-align: center;
    }
    .toast {
      position: fixed;
      left: 50%;
      bottom: 20px;
      transform: translateX(-50%);
      max-width: min(560px, calc(100vw - 32px));
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 8px 8px 16px;
      border-radius: 10px;
      background: #2b2b2b;
      color: #fff;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
      z-index: 5;
    }
    .toast.bad {
      background: var(--error-color, #c62828);
    }
    :host([narrow]) main {
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      padding: 10px;
      gap: 10px;
    }
    :host([narrow]) .plan {
      flex: none;
      height: 56vh;
    }
    :host([narrow]) aside {
      overflow: visible;
    }
  `;
}

// After an update the browser can load a newer copy of this file into a page
// that already has the panel. The first definition stays until a refresh.
if (!customElements.get("lightstage-panel")) customElements.define("lightstage-panel", LightstagePanel);

declare global {
  interface HTMLElementTagNameMap {
    "lightstage-panel": LightstagePanel;
  }
}
