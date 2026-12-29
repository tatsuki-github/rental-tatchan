import { describe, expect, it } from "vitest";
import {
  isValidReplyEmail,
  roleIdToRequestKind,
  shouldFlagDirectRequestDistress,
  validateDirectRequest,
} from "./direct-request.ts";

const VALID_UUID = "123e4567-e89b-42d3-a456-426614174000";

describe("direct-request validation", () => {
  it("accepts valid structured request and strips control/bidi characters", () => {
    const result = validateDirectRequest({
      name: "たなか\u200B",
      replyEmail: "Tanaka@Example.COM",
      roleId: "running-coach",
      kind: "coaching",
      preferredFormat: "email_async",
      summary: "週間メニューの要約\r\n2行目",
      message: "本番前の調整について直接相談したいです。",
      idempotencyKey: VALID_UUID,
      website: "",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.name).toBe("たなか");
      expect(result.data.replyEmail).toBe("tanaka@example.com");
      expect(result.data.summary).toBe("週間メニューの要約\n2行目");
    }
  });

  it("rejects header injection attempts and malformed reply emails", () => {
    expect(isValidReplyEmail("user@example.com")).toBe(true);
    expect(isValidReplyEmail("user@example.com\r\nBcc:evil@example.com")).toBe(
      false,
    );
    expect(isValidReplyEmail("a,b@example.com")).toBe(false);
    expect(isValidReplyEmail("bad..name@example.com")).toBe(false);
    expect(isValidReplyEmail("user@localhost")).toBe(false);
    expect(isValidReplyEmail("user@-bad.com")).toBe(false);
  });

  it("rejects short messages, bad idempotency keys, and invalid roleId", () => {
    const result = validateDirectRequest({
      name: "",
      replyEmail: "invalid",
      roleId: "unknown-role",
      kind: "bad",
      preferredFormat: "bad",
      summary: "",
      message: "短い",
      idempotencyKey: "not-a-uuid",
      website: "",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThanOrEqual(5);
    }
  });

  it("maps roleIds to request kinds and detects life_talk distress", () => {
    expect(roleIdToRequestKind("running-coach")).toBe("coaching");
    expect(roleIdToRequestKind("whyly-tutor")).toBe("tutoring");
    expect(roleIdToRequestKind("automation-engineer")).toBe("automation");
    expect(roleIdToRequestKind("life-counselor")).toBe("life_talk");
    expect(roleIdToRequestKind(null)).toBe("general");

    expect(
      shouldFlagDirectRequestDistress({
        roleId: "life-counselor",
        kind: "life_talk",
        summary: "",
        message: "最近ずっと眠れないし限界に感じています",
      }),
    ).toBe(true);
    expect(
      shouldFlagDirectRequestDistress({
        roleId: "running-coach",
        kind: "coaching",
        summary: "",
        message: "練習が限界まで追い込めたか知りたい",
      }),
    ).toBe(false);
  });
});
