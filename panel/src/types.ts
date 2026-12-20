// What the integration sends. The panel draws these and computes no frames.

export interface Room {
  id: string;
  name?: string;
  area?: string;
  height?: number;
  outline?: number[][];
}

export interface Anchor {
  id: string;
  name?: string;
  estimated?: boolean;
  at: number[];
  room?: string;
}

export interface LightEntry {
  entity?: string | null;
  at?: number[];
  label?: string;
  estimated?: boolean;
  [key: string]: unknown;
}

export interface Unplaced {
  entity: string;
  name: string;
  area: string | null;
  colour: boolean;
  is_group: boolean;
}

export interface Fixture {
  id: string;
  name?: string;
  room?: string;
  shape?: string;
  path?: number[][];
  group?: string;
  switch?: string;
  role?: string;
  mount?: string;
  beam?: string;
  entity?: string | null;
  lights?: LightEntry[];
}

export interface Floor {
  id: string;
  name?: string;
  rooms?: Room[];
  anchors?: Anchor[];
  fixtures?: Fixture[];
}

export interface LayoutDoc {
  version: number;
  floors: Floor[];
}

export interface Spot {
  label: string;
  entity: string | null;
  floor: string;
  room: string | null;
  fixture: string;
  at: [number, number, number];
  role: string;
  mount: string;
  beam: string;
  estimated: boolean;
  switch?: string;
}

export interface SceneEntry {
  scene_id: string;
  name: string;
  description?: string | null;
  moves: boolean;
}

export interface Status {
  playing: string | null;
  last_stop?: string | null;
  lights?: number;
  step?: number;
  skipped_steps?: number;
  moving?: boolean;
}

export interface PlanMeta {
  kind: string;
  version: number;
  x: number;
  y: number;
  metres_per_pixel: number;
  opacity: number;
}

export interface Home {
  plans: Record<string, PlanMeta>;
  layout: LayoutDoc;
  spots: Spot[];
  scenes: SceneEntry[];
  palette: Record<string, unknown>;
  status: Status;
}

export interface Report {
  ok: boolean;
  name: string;
  problems: string[];
  waiting: string[];
  cannot: string[];
  notes: string[];
  layers: { layer: number; selects: string[]; paint: string }[];
  left_alone: string[];
  steps: number;
  step_seconds: number | null;
  moves: boolean;
  lights: number;
  cost: Record<
    string,
    { commands: number; seconds: number; commands_per_second: number; fits: boolean }
  >;
}

export interface FramePaint {
  fill: string;
  on: boolean;
  text: string;
}

export interface Preview {
  report: Report;
  steps: Record<string, FramePaint>[];
  fade: number;
}

// The parts of Home Assistant's `hass` object the panel uses.
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export interface Hass {
  states: Record<string, HassEntity>;
  areas?: Record<string, { area_id: string; name: string }>;
  fetchWithAuth(path: string, init?: RequestInit): Promise<Response>;
  connection: {
    sendMessagePromise<T>(message: Record<string, unknown>): Promise<T>;
    subscribeMessage<T>(
      callback: (event: T) => void,
      message: Record<string, unknown>,
    ): Promise<() => void>;
  };
}

export interface ApiError {
  code: string;
  message: string;
}
