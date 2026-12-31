import { describe, expect, it } from "vitest";
import {
  TIP_AMOUNT_PRESETS_JPY,
  TIP_CHECKOUT_TOS_MESSAGE,
  isTipConfigDto,
  isTipStatusDto,
  isTippingFlagEnabled,
  isValidStripeSessionId,
  isValidTipAmountJpy,
  validateTipCheckoutRequest,
} from "./tipping.ts";

describe("tipping domain", () => {
  it("validates preset JPY amounts and rejects arbitrary, negative, or non-integer amounts", () => {
    for (const amount of TIP_AMOUNT_PRESETS_JPY) {
      expect(isValidTipAmountJpy(amount)).toBe(true);
    }
    expect(isValidTipAmountJpy(100)).toBe(false);
    expect(isValidTipAmountJpy(500.5)).toBe(false);
    expect(isValidTipAmountJpy(-300)).toBe(false);
    expect(isValidTipAmountJpy("500")).toBe(false);
  });

  it("validates tip checkout requests and sanitizes returnPath against open redirects", () => {
    const ok = validateTipCheckoutRequest({
      amountJpy: 500,
      cheerTag: "helpful_menu",
      roleId: "running-coach",
      returnPath: "https://evil.example/phish",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.returnPath).toBe("/tip");
      expect(ok.data.cheerTag).toBe("helpful_menu");
      expect(ok.data.roleId).toBe("running-coach");
    }

    const bad = validateTipCheckoutRequest({
      amountJpy: 999,
      cheerTag: "free_text_attack",
      roleId: "unknown_role",
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.errors).toHaveLength(3);
    }
  });

  it("checks tipping flag, session IDs, DTO guards, and avoids charity/donation phrasing", () => {
    expect(isTippingFlagEnabled("true")).toBe(true);
    expect(isTippingFlagEnabled(" true ")).toBe(true);
    expect(isTippingFlagEnabled("false")).toBe(false);
    expect(isTippingFlagEnabled(undefined)).toBe(false);

    expect(isValidStripeSessionId("cs_test_a1b2c3d4e5")).toBe(true);
    expect(isValidStripeSessionId("pi_1234567890")).toBe(false);
    expect(isValidStripeSessionId("cs_short")).toBe(false);

    expect(
      isTipStatusDto({
        status: "completed",
        amountJpy: 1000,
        cheerTag: "thank_you",
      }),
    ).toBe(true);
    expect(isTipStatusDto({ status: "completed", amountJpy: 999 })).toBe(false);
    expect(isTipConfigDto({ enabled: true })).toBe(true);
    expect(isTipConfigDto({ enabled: "true" })).toBe(false);

    expect(TIP_CHECKOUT_TOS_MESSAGE).not.toContain("寄付");
    expect(TIP_CHECKOUT_TOS_MESSAGE).toContain("自動更新なし");
    expect(TIP_CHECKOUT_TOS_MESSAGE).toContain("対価なし");
  });
});
