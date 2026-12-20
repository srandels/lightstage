// The Lightstage panel. It shows the plan and the scenes, and asks the
// integration for everything: the layout, the checks, the frames, playing.

import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { Api, reason } from "./api";
import { liveLook } from "./plan";
import type { Look } from "./plan";
import "./plan-view";
import type { Hass, Home, Preview, Spot } from "./types";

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
      const floors = this.home.layout.floors.map((floor) => floor.id);
      if (!this.floorId || !floors.includes(this.floorId)) this.floorId = floors[0];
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
    window.clearTimeout(this.reloadTimer);
    this.reloadTimer = window.setTimeout(async () => {
      await this.load();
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
    for (const spot of this.floorSpots) {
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
    const floors = this.home.layout.floors;
    const floor = floors.find((f) => f.id === this.floorId);
    const looks = this.looks();
    return html`
      <header>
        ${this.narrow
          ? html`<button class="icon" aria-label="Menu" @click=${this.toggleMenu}>☰</button>`
          : nothing}
        <h1>Lightstage</h1>
        ${floors.length > 1
          ? html`<nav aria-label="Floors">
              ${floors.map(
                (f) =>
                  html`<button
                    class="tab ${f.id === this.floorId ? "on" : ""}"
                    aria-pressed=${f.id === this.floorId}
                    @click=${() => {
                      this.floorId = f.id;
                      this.selected = null;
                    }}
                  >
                    ${f.name ?? f.id}
                  </button>`,
              )}
            </nav>`
          : nothing}
        <span class="grow"></span>
        ${this.statusChip()}
      </header>
      <main>
        <section class="plan">
          ${floors.length
            ? html`<ls-plan
                  .floor=${floor}
                  .spots=${this.floorSpots}
                  .looks=${looks}
                  .selected=${this.selected}
                  @spot-selected=${(event: CustomEvent) => (this.selected = event.detail.label)}
                ></ls-plan>
                <div class="mode ${this.previewing ? "preview" : ""}">
                  ${this.previewing
                    ? html`Preview of <b>${this.preview!.report.name}</b>${this.preview!.steps
                          .length > 1
                          ? html`, step ${this.step + 1} of ${this.preview!.steps.length}`
                          : nothing}.
                        No light is touched.`
                    : html`The lights as they are now.`}
                </div>
                ${this.spotCard(looks)}`
            : html`<div class="empty">
                <h2>No layout yet</h2>
                <p>
                  Lightstage needs to know where the lights are. An agent can set a home up with
                  you through the Lightstage tools, or you can try the made-up example house by
                  removing Lightstage and adding it again with the example house ticked.
                </p>
                <p>Drawing a layout here is not built yet.</p>
              </div>`}
        </section>
        <aside>${this.scenesCard()}</aside>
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
