import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGuestWithTokenHash,
  getGuestPlanTier,
  getStoredSubscriptionSummary,
} from "./billing-repository.ts";
import {
  type BillingStripeGateway,
  createD1BillingStore,
  handleStripeWebhookEvent,
  startPassCheckoutSession,
} from "./billing-service.ts";
import { createSqliteD1Adapter } from "./d1-test-helper.ts";
import app, { resetRateLimitStore } from "./index.ts";

function makePassWebhookEvent(
  eventId: string,
  sessionId: string,
  createdSec: number,
  overrides: Partial<Stripe.Checkout.Session> = {},
): Stripe.Event {
  return {
    id: eventId,
    object: "event",
    type: "checkout.session.completed",
    created: createdSec,
    data: {
      object: {
        id: sessionId,
        object: "checkout.session",
        mode: "payment",
        payment_status: "paid",
        currency: "jpy",
        amount_total: 480,
        client_reference_id: "guest-pass-1",
        metadata: {
          source: "rental-tatchan",
          payment_kind: "pass_30d",
          guest_id: "guest-pass-1",
        },
        ...overrides,
      } as Stripe.Checkout.Session,
    },
  } as unknown as Stripe.Event;
}

describe("30-day one-time Plus pass", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("grants Plus access for 30 days, extends on repeat purchase, and expires cleanly back to free", async () => {
    const db = createSqliteD1Adapter();
    const baseSec = Math.floor(Date.parse("2026-12-31T00:00:00.000Z") / 1000);
    await createGuestWithTokenHash(db, "guest-pass-1", "tok-pass-1");
    const store = createD1BillingStore(db);
    const createPassCheckoutSession = vi
      .fn<NonNullable<BillingStripeGateway["createPassCheckoutSession"]>>()
      .mockResolvedValue("https://checkout.stripe.com/c/pay/cs_test_pass");
    const gateway: BillingStripeGateway = {
      createCustomer: vi.fn(),
      createCheckoutSession: vi.fn(),
      createPassCheckoutSession,
      createPortalSession: vi.fn(),
      retrieveSubscription: vi.fn(),
    };

    const url = await startPassCheckoutSession({
      store,
      gateway,
      guestId: "guest-pass-1",
      appOrigin: "https://rental.tatchan.app",
      returnPath: "/pricing",
    });
    expect(url).toBe("https://checkout.stripe.com/c/pay/cs_test_pass");

    const onOpsAlert = vi.fn().mockResolvedValue(undefined);
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: makePassWebhookEvent("evt_pass_1", "cs_test_pass_1", baseSec),
      onOpsAlert,
    });
    expect(onOpsAlert).toHaveBeenCalledWith({
      kind: "stripe_pass_completed",
      status: "active",
      amountJpy: 480,
    });

    expect(
      await getGuestPlanTier(db, "guest-pass-1", "2027-01-15T00:00:00.000Z"),
    ).toBe("plus");
    const midSummary = await getStoredSubscriptionSummary(
      db,
      "guest-pass-1",
      "2027-01-15T00:00:00.000Z",
    );
    expect(midSummary.planTier).toBe("plus");
    expect(midSummary.passExpiresAt).toBe("2027-01-30T00:00:00.000Z");

    // Buying a second pass before expiry extends by +30 days.
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: makePassWebhookEvent(
        "evt_pass_2",
        "cs_test_pass_2",
        baseSec + 10 * 86400,
      ),
    });
    const extendedSummary = await getStoredSubscriptionSummary(
      db,
      "guest-pass-1",
      "2027-02-10T00:00:00.000Z",
    );
    expect(extendedSummary.planTier).toBe("plus");
    expect(extendedSummary.passExpiresAt).toBe("2027-03-01T00:00:00.000Z");

    // After expiry, effective tier automatically returns to free with no cron needed.
    expect(
      await getGuestPlanTier(db, "guest-pass-1", "2027-03-02T00:00:00.000Z"),
    ).toBe("free");
  });

  it("rejects pass checkout when disabled and ignores wrong webhook amount", async () => {
    const db = createSqliteD1Adapter();
    const res = await app.request(
      "/api/stripe/pass-checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost",
        },
        body: JSON.stringify({ returnPath: "/pricing" }),
      },
      { DB: db, BILLING_CHECKOUT_ENABLED: "false" },
    );
    expect(res.status).toBe(503);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    await createGuestWithTokenHash(db, "guest-pass-1", "tok-pass-bad");
    await handleStripeWebhookEvent({
      store: createD1BillingStore(db),
      gateway: {
        createCustomer: vi.fn(),
        createCheckoutSession: vi.fn(),
        createPortalSession: vi.fn(),
        retrieveSubscription: vi.fn(),
      },
      event: makePassWebhookEvent(
        "evt_pass_bad",
        "cs_test_pass_bad",
        1_767_225_600,
        {
          amount_total: 100,
        },
      ),
    });
    expect(
      await getGuestPlanTier(db, "guest-pass-1", "2026-12-31T00:00:00.000Z"),
    ).toBe("free");
    warnSpy.mockRestore();
  });
});
