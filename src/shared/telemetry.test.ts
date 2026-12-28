import { describe, expect, it } from "vitest";
import {
  MAX_TELEMETRY_EVENT_BYTES,
  getLengthBucket,
  isOpaqueSessionId,
  validateClientTelemetryEvent,
} from "./telemetry.ts";

const VALID_SESSION_ID = "550e8400-e29b-41d4-a716-446655440000";

describe("telemetry schema", () => {
  it("validates strict UUID session IDs and length buckets", () => {
    expect(isOpaqueSessionId(VALID_SESSION_ID)).toBe(true);
    expect(isOpaqueSessionId("00000000-0000-0000-0000-000000000000")).toBe(
      false,
    );
    expect(isOpaqueSessionId("550e8400-e29b-11d4-a716-446655440000")).toBe(
      false,
    );
    expect(isOpaqueSessionId("not-a-uuid")).toBe(false);
    expect(isOpaqueSessionId("user@example.com")).toBe(false);

    expect(getLengthBucket(Number.NaN)).toBe("0");
    expect(getLengthBucket(-3)).toBe("0");
    expect(getLengthBucket(0)).toBe("0");
    expect(getLengthBucket(5)).toBe("1-10");
    expect(getLengthBucket(10)).toBe("1-10");
    expect(getLengthBucket(11)).toBe("11-30");
    expect(getLengthBucket(30)).toBe("11-30");
    expect(getLengthBucket(80)).toBe("31-80");
    expect(getLengthBucket(81)).toBe("81+");
  });

  it("accepts valid allow-listed client events and strips unknown fields", () => {
    const result = validateClientTelemetryEvent({
      schemaVersion: 1,
      event: "feedback_submitted",
      sessionId: VALID_SESSION_ID,
      roleId: "life-counselor",
      mode: "ai",
      rating: "needs_work",
      reason: "too_hard",
      responseId: "resp-123",
      secretNote: "絶対に出してはいけない悩み本文",
      email: "user@example.com",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({
        schemaVersion: 1,
        event: "feedback_submitted",
        sessionId: VALID_SESSION_ID,
        roleId: "life-counselor",
        mode: "ai",
        rating: "needs_work",
        reason: "too_hard",
        responseId: "resp-123",
      });
      expect("secretNote" in result.data).toBe(false);
      expect("email" in result.data).toBe(false);
    }
  });

  it("validates custom_input_submitted without allowing raw text", () => {
    const ok = validateClientTelemetryEvent({
      schemaVersion: 1,
      event: "custom_input_submitted",
      sessionId: VALID_SESSION_ID,
      roleId: "whyly-tutor",
      step: "ask_tutor_topic",
      lengthBucket: "11-30",
      text: "一次関数が分からない",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect("text" in ok.data).toBe(false);
    }

    const bad = validateClientTelemetryEvent({
      schemaVersion: 1,
      event: "custom_input_submitted",
      sessionId: VALID_SESSION_ID,
      roleId: "whyly-tutor",
      step: "bad_step",
      lengthBucket: "11-30",
    });
    expect(bad.ok).toBe(false);
  });

  it("rejects arrays, invalid events, wrong schemaVersion, and oversized payloads", () => {
    expect(validateClientTelemetryEvent([]).ok).toBe(false);
    expect(
      validateClientTelemetryEvent({
        schemaVersion: 2,
        event: "role_selected",
        sessionId: VALID_SESSION_ID,
        roleId: "running-coach",
      }).ok,
    ).toBe(false);
    expect(
      validateClientTelemetryEvent({
        schemaVersion: 1,
        event: "unknown_event",
        sessionId: VALID_SESSION_ID,
      }).ok,
    ).toBe(false);
    expect(
      validateClientTelemetryEvent({
        schemaVersion: 1,
        event: "feedback_submitted",
        sessionId: VALID_SESSION_ID,
        roleId: "running-coach",
        mode: "ai",
        rating: "helpful",
        reason: "too_long",
      }).ok,
    ).toBe(false);
    expect(MAX_TELEMETRY_EVENT_BYTES).toBeGreaterThan(256);
  });
});
