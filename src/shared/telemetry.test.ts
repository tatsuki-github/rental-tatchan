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

    const starter = validateClientTelemetryEvent({
      schemaVersion: 1,
      event: "bot_starter_clicked",
      sessionId: VALID_SESSION_ID,
      category: "running",
      question: "質問本文は保存されない",
    });
    expect(starter.ok).toBe(true);
    if (starter.ok) {
      expect("question" in starter.data).toBe(false);
    }

    const completed = validateClientTelemetryEvent({
      schemaVersion: 1,
      event: "bot_chat_completed",
      sessionId: VALID_SESSION_ID,
      mode: "rule_based",
      confidence: "none",
      quotaExceeded: true,
    });
    expect(completed.ok).toBe(true);

    expect(
      validateClientTelemetryEvent({
        schemaVersion: 1,
        event: "bot_share_clicked",
        sessionId: VALID_SESSION_ID,
        hasExcerpt: true,
      }).ok,
    ).toBe(true);

    expect(
      validateClientTelemetryEvent({
        schemaVersion: 1,
        event: "bot_direct_cta_clicked",
        sessionId: VALID_SESSION_ID,
        source: "no_info",
      }).ok,
    ).toBe(true);

    expect(
      validateClientTelemetryEvent({
        schemaVersion: 1,
        event: "bot_direct_cta_clicked",
        sessionId: VALID_SESSION_ID,
        source: "unknown_source",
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

  it("validates funnel and share events while rejecting invalid channel/roleId and stripping extra keys", () => {
    const simpleEvents = [
      "pricing_viewed",
      "checkout_clicked",
      "portal_clicked",
      "sync_code_issued",
      "sync_code_restored",
    ] as const;

    for (const event of simpleEvents) {
      const res = validateClientTelemetryEvent({
        schemaVersion: 1,
        event,
        sessionId: VALID_SESSION_ID,
        stripeSessionId: "cs_live_secret",
        email: "user@example.com",
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data).toEqual({
          schemaVersion: 1,
          event,
          sessionId: VALID_SESSION_ID,
        });
      }
    }

    const reqView = validateClientTelemetryEvent({
      schemaVersion: 1,
      event: "request_page_viewed",
      sessionId: VALID_SESSION_ID,
      roleId: null,
      message: "秘密の相談本文",
    });
    expect(reqView.ok).toBe(true);
    if (reqView.ok) {
      expect(reqView.data).toEqual({
        schemaVersion: 1,
        event: "request_page_viewed",
        sessionId: VALID_SESSION_ID,
        roleId: null,
      });
    }

    const reqSub = validateClientTelemetryEvent({
      schemaVersion: 1,
      event: "request_submitted",
      sessionId: VALID_SESSION_ID,
      roleId: "running-coach",
      referenceId: "REQ-SECRET",
    });
    expect(reqSub.ok).toBe(true);
    if (reqSub.ok) {
      expect(reqSub.data).toEqual({
        schemaVersion: 1,
        event: "request_submitted",
        sessionId: VALID_SESSION_ID,
        roleId: "running-coach",
      });
    }
    expect(
      validateClientTelemetryEvent({
        schemaVersion: 1,
        event: "request_submitted",
        sessionId: VALID_SESSION_ID,
        roleId: "unknown-role",
      }).ok,
    ).toBe(false);

    const shareOk = validateClientTelemetryEvent({
      schemaVersion: 1,
      event: "share_clicked",
      sessionId: VALID_SESSION_ID,
      roleId: "life-counselor",
      channel: "x",
      note: "shared text must be dropped",
    });
    expect(shareOk.ok).toBe(true);
    if (shareOk.ok) {
      expect(shareOk.data).toEqual({
        schemaVersion: 1,
        event: "share_clicked",
        sessionId: VALID_SESSION_ID,
        roleId: "life-counselor",
        channel: "x",
      });
    }

    expect(
      validateClientTelemetryEvent({
        schemaVersion: 1,
        event: "share_clicked",
        sessionId: VALID_SESSION_ID,
        roleId: "life-counselor",
        channel: "evil_channel",
      }).ok,
    ).toBe(false);
  });
});
