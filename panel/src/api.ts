// The panel's side of the integration's websocket commands.

import type { ApiError, Hass, Home, PlanMeta, Preview, Status } from "./types";

export class Api {
  constructor(private readonly hass: () => Hass) {}

  private send<T>(kind: string, fields: Record<string, unknown> = {}): Promise<T> {
    return this.hass().connection.sendMessagePromise<T>({
      type: `lightstage/${kind}`,
      ...fields,
    });
  }

  home(): Promise<Home> {
    return this.send<Home>("home");
  }

  /** Run one operation: the same list the actions and the agent tools use. */
  run<T = Record<string, unknown>>(
    operation: string,
    data: Record<string, unknown> = {},
  ): Promise<T> {
    return this.send<T>("run", { operation, data });
  }

  status(): Promise<Status> {
    return this.run<Status>("status");
  }

  /** Check a scene and get its frames to draw. Touches no light. */
  preview(scene: string): Promise<Preview> {
    return this.send<Preview>("preview", { scene });
  }

  async sceneText(sceneId: string): Promise<string> {
    const answer = await this.send<{ text: string }>("scene_text", {
      scene_id: sceneId,
    });
    return answer.text;
  }

  /** Say where a floor's plan image sits and how big a pixel of it is. */
  setPlan(floor: string, fields: Partial<PlanMeta>): Promise<PlanMeta> {
    return this.send<PlanMeta>("set_plan", { floor, ...fields });
  }

  /** A floor's plan image. It is fetched signed in: it is a floor plan. */
  async planImage(floor: string, version: number): Promise<Blob> {
    const response = await this.hass().fetchWithAuth(
      `/api/lightstage/plan/${floor}?v=${version}`,
    );
    if (!response.ok) throw { code: "refused", message: "The plan image could not be loaded." };
    return response.blob();
  }

  async uploadPlan(floor: string, file: File): Promise<void> {
    const body = new FormData();
    body.append("file", file);
    const response = await this.hass().fetchWithAuth(`/api/lightstage/plan/${floor}`, {
      method: "POST",
      body,
    });
    if (response.ok) return;
    let message = `The picture was not taken (${response.status}).`;
    if (response.status === 413) message = "That picture is too big. The limit is 12 MB.";
    try {
      message = ((await response.json()) as { message?: string }).message ?? message;
    } catch {
      // Not every refusal comes with words.
    }
    throw { code: "refused", message };
  }

  /** Give a video of the lights running the pattern, and get what it showed. */
  async readVideo(file: File): Promise<VideoReading> {
    const body = new FormData();
    body.append("file", file);
    const response = await this.hass().fetchWithAuth("/api/lightstage/camera", {
      method: "POST",
      body,
    });
    if (response.ok) return (await response.json()) as VideoReading;
    let message = `The video was not read (${response.status}).`;
    if (response.status === 413) message = "That video is too big. Film only the pattern.";
    try {
      message = ((await response.json()) as { message?: string }).message ?? message;
    } catch {
      // Not every refusal comes with words.
    }
    throw { code: "refused", message };
  }

  async removePlan(floor: string): Promise<void> {
    await this.hass().fetchWithAuth(`/api/lightstage/plan/${floor}`, { method: "DELETE" });
  }

  /** Hear when the layout, scenes, palette, plan images or player change. */
  subscribe(heard: (what: string) => void): Promise<() => void> {
    return this.hass().connection.subscribeMessage<{ changed: string }>(
      (event) => heard(event.changed),
      { type: "lightstage/subscribe" },
    );
  }
}

/** The reason a call was refused, as a sentence to show. */
export function reason(error: unknown): string {
  const known = error as Partial<ApiError> | undefined;
  if (known && typeof known.message === "string") return known.message;
  return String(error);
}

/** What the hub read from a video of the pattern. */
export interface VideoReading {
  seen: { entity: string; x: number; y: number; size: number; sure: number; name: string }[];
  missing: string[];
  notes: string[];
  picture: string | null;
}
