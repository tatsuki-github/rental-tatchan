import { afterEach, describe, expect, it, vi } from "vitest";
import { isOpaqueSessionId } from "../shared/telemetry.ts";
import { createSessionId, sendTelemetryEvent } from "./telemetry.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("client telemetry sender", () => {
  it("generates an opaque UUID v4 sessionId", () => {
    const id = createSessionId();
    expect(isOpaqueSessionId(id)).toBe(true);
  });

  it("posts structured JSON events with keepalive to /api/events", () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ ok: true }), { status: 202 }),
      );

    const sessionId = createSessionId();
    sendTelemetryEvent({
      schemaVersion: 1,
      event: "role_selected",
      sessionId,
      roleId: "running-coach",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe("/api/events");
    expect(init).toMatchObject({
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      schemaVersion: 1,
      event: "role_selected",
      sessionId,
      roleId: "running-coach",
    });
  });

  it("swallows network rejections and synchronous throws safely", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("offline"));

    expect(() =>
      sendTelemetryEvent({
        schemaVersion: 1,
        event: "role_restarted",
        sessionId: createSessionId(),
        roleId: "whyly-tutor",
      }),
    ).not.toThrow();

    await Promise.resolve();

    vi.spyOn(globalThis, "fetch").mockImplementationOnce(() => {
      throw new Error("sync boom");
    });

    expect(() =>
      sendTelemetryEvent({
        schemaVersion: 1,
        event: "role_restarted",
        sessionId: createSessionId(),
        roleId: "automation-engineer",
      }),
    ).not.toThrow();
  });
});
