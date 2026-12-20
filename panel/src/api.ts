// The panel's side of the integration's websocket commands.

import type { ApiError, Hass, Home, Preview, Status } from "./types";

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

  /** Hear when the layout, scenes, palette or player change. */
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
