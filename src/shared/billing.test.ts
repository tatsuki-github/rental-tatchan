import { describe, expect, it } from "vitest";
import {
  DEFAULT_SUBSCRIPTION_SUMMARY,
  FREE_DAILY_AI_LIMIT,
  PLUS_DAILY_AI_LIMIT,
  formatJpy,
  getDailyAiLimitForPlan,
  isAiUsageSummary,
  isBillingCheckoutFlagEnabled,
  isEntitledStatus,
  isSubscriptionSummaryDto,
  mapStripeStatusToPlanTier,
  normalizeStripeSubscriptionStatus,
  sanitizeReturnPath,
} from "./billing.ts";

describe("billing shared domain", () => {
  it("normalizes Stripe subscription statuses and maps entitlements strictly", () => {
    expect(normalizeStripeSubscriptionStatus("active")).toBe("active");
    expect(normalizeStripeSubscriptionStatus("trialing")).toBe("trialing");
    expect(normalizeStripeSubscriptionStatus("canceled")).toBe("canceled");
    expect(normalizeStripeSubscriptionStatus("unknown_future")).toBe(
      "incomplete",
    );

    expect(isEntitledStatus("active")).toBe(true);
    expect(isEntitledStatus("trialing")).toBe(true);
    expect(isEntitledStatus("past_due")).toBe(false);
    expect(isEntitledStatus("canceled")).toBe(false);
    expect(isEntitledStatus("none")).toBe(false);

    expect(mapStripeStatusToPlanTier("active")).toBe("plus");
    expect(mapStripeStatusToPlanTier("past_due")).toBe("free");
    expect(getDailyAiLimitForPlan("free")).toBe(FREE_DAILY_AI_LIMIT);
    expect(getDailyAiLimitForPlan("plus")).toBe(PLUS_DAILY_AI_LIMIT);
  });

  it("formats JPY and checks explicit feature flag", () => {
    expect(formatJpy(480)).toBe("¥480");
    expect(formatJpy(1200)).toBe("¥1,200");
    expect(isBillingCheckoutFlagEnabled("true")).toBe(true);
    expect(isBillingCheckoutFlagEnabled(" true ")).toBe(true);
    expect(isBillingCheckoutFlagEnabled("false")).toBe(false);
    expect(isBillingCheckoutFlagEnabled(undefined)).toBe(false);
  });

  it("sanitizes return paths against open redirects and control chars", () => {
    expect(sanitizeReturnPath("/pricing")).toBe("/pricing");
    expect(sanitizeReturnPath("/request")).toBe("/request");
    expect(sanitizeReturnPath("https://evil.example/")).toBe("/pricing");
    expect(sanitizeReturnPath("//evil.example")).toBe("/pricing");
    expect(sanitizeReturnPath("/ok\\evil")).toBe("/pricing");
    expect(sanitizeReturnPath("/ok\r\nSet-Cookie:x=1")).toBe("/pricing");
    expect(sanitizeReturnPath(`/${"a".repeat(201)}`)).toBe("/pricing");
  });

  it("validates SubscriptionSummaryDto runtime shape", () => {
    expect(isSubscriptionSummaryDto(DEFAULT_SUBSCRIPTION_SUMMARY)).toBe(true);
    expect(
      isSubscriptionSummaryDto({
        ...DEFAULT_SUBSCRIPTION_SUMMARY,
        planTier: "plus",
        status: "active",
        dailyAiUsed: 5,
        dailyAiLimit: 50,
      }),
    ).toBe(true);
    expect(isSubscriptionSummaryDto({ planTier: "enterprise" })).toBe(false);
    expect(
      isSubscriptionSummaryDto({
        ...DEFAULT_SUBSCRIPTION_SUMMARY,
        dailyAiUsed: -1,
      }),
    ).toBe(false);
  });

  it("validates AiUsageSummary strictly", () => {
    expect(isAiUsageSummary({ used: 0, limit: 3, planTier: "free" })).toBe(
      true,
    );
    expect(isAiUsageSummary({ used: 5, limit: 50, planTier: "plus" })).toBe(
      true,
    );
    expect(isAiUsageSummary({ used: -1, limit: 3, planTier: "free" })).toBe(
      false,
    );
    expect(isAiUsageSummary({ used: 1, limit: 0, planTier: "free" })).toBe(
      false,
    );
    expect(isAiUsageSummary({ used: 1.5, limit: 3, planTier: "free" })).toBe(
      false,
    );
    expect(isAiUsageSummary({ used: 1, limit: 3, planTier: "pro" })).toBe(
      false,
    );
    expect(isAiUsageSummary(null)).toBe(false);
  });
});
