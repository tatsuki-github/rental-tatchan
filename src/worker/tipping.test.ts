import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGuestWithTokenHash,
  findTipEventBySessionId,
} from "./billing-repository.ts";
import {
  type BillingStripeGateway,
  createD1BillingStore,
  handleStripeWebhookEvent,
  startTipCheckoutSession,
} from "./billing-service.ts";
import { createSqliteD1Adapter } from "./d1-test-helper.ts";
import { hashGuestToken, signGuestToken } from "./guest-auth.ts";
import app, { resetRateLimitStore } from "./index.ts";

const TEST_SESSION_SECRET = "s".repeat(32);

function makeTipWebhookEvent(
  eventId: string,
  sessionOverrides: Partial<Stripe.Checkout.Session> = {},
): Stripe.Event {
  return {
    id: eventId,
    object: "event",
    type: "checkout.session.completed",
    created: 1_767_225_600,
    data: {
      object: {
        id: "cs_test_tip_00123456",
        object: "checkout.session",
        mode: "payment",
        payment_status: "paid",
        currency: "jpy",
        amount_total: 500,
        client_reference_id: "guest-tip-1",
        metadata: {
          source: "rental-tatchan",
          payment_kind: "tip",
          amount_jpy: "500",
          cheer_tag: "helpful_menu",
          role_id: "running-coach",
          guest_id: "guest-tip-1",
        },
        ...sessionOverrides,
      } as Stripe.Checkout.Session,
    },
  } as unknown as Stripe.Event;
}

describe("tipping backend & webhook", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("starts a one-time tip Checkout session and records webhook idempotently without polluting subscriptions", async () => {
    const db = createSqliteD1Adapter();
    await createGuestWithTokenHash(db, "guest-tip-1", "tok-hash-1");
    const store = createD1BillingStore(db);
    const createTipCheckoutSession = vi
      .fn<NonNullable<BillingStripeGateway["createTipCheckoutSession"]>>()
      .mockResolvedValue("https://checkout.stripe.com/c/pay/cs_test_tip");
    const gateway: BillingStripeGateway = {
      createCustomer: vi.fn(),
      createCheckoutSession: vi.fn(),
      createTipCheckoutSession,
      createPortalSession: vi.fn(),
      retrieveSubscription: vi.fn(),
    };

    const url = await startTipCheckoutSession({
      store,
      gateway,
      guestId: "guest-tip-1",
      amountJpy: 500,
      cheerTag: "helpful_menu",
      roleId: "running-coach",
      appOrigin: "https://rental.tatchan.app",
      returnPath: "/tip",
    });
    expect(url).toBe("https://checkout.stripe.com/c/pay/cs_test_tip");
    expect(createTipCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        amountJpy: 500,
        cheerTag: "helpful_menu",
        roleId: "running-coach",
        successUrl:
          "https://rental.tatchan.app/tip/success?session_id={CHECKOUT_SESSION_ID}",
      }),
    );

    const onOpsAlert = vi.fn().mockResolvedValue(undefined);
    const first = await handleStripeWebhookEvent({
      store,
      gateway,
      event: makeTipWebhookEvent("evt_tip_1"),
      onOpsAlert,
    });
    expect(first).toEqual({
      handled: true,
      duplicate: false,
      eventType: "checkout.session.completed",
    });

    const dup = await handleStripeWebhookEvent({
      store,
      gateway,
      event: makeTipWebhookEvent("evt_tip_1"),
      onOpsAlert,
    });
    expect(dup.duplicate).toBe(true);
    expect(onOpsAlert).toHaveBeenCalledTimes(1);
    expect(onOpsAlert).toHaveBeenCalledWith({
      kind: "stripe_tip_completed",
      status: "active",
      amountJpy: 500,
      cheerTag: "helpful_menu",
    });

    const stored = await findTipEventBySessionId(db, "cs_test_tip_00123456");
    expect(stored).toMatchObject({
      stripeSessionId: "cs_test_tip_00123456",
      guestId: "guest-tip-1",
      amountJpy: 500,
      roleId: "running-coach",
      cheerTag: "helpful_menu",
      status: "completed",
    });
    expect(gateway.retrieveSubscription).not.toHaveBeenCalled();
  });

  it("ignores unpaid, non-JPY, or tampered tip webhook amounts", async () => {
    const db = createSqliteD1Adapter();
    const store = createD1BillingStore(db);
    const gateway: BillingStripeGateway = {
      createCustomer: vi.fn(),
      createCheckoutSession: vi.fn(),
      createPortalSession: vi.fn(),
      retrieveSubscription: vi.fn(),
    };
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    await handleStripeWebhookEvent({
      store,
      gateway,
      event: makeTipWebhookEvent("evt_unpaid", { payment_status: "unpaid" }),
    });
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: makeTipWebhookEvent("evt_usd", { currency: "usd" }),
    });
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: makeTipWebhookEvent("evt_tampered", { amount_total: 123 }),
    });

    expect(
      await findTipEventBySessionId(db, "cs_test_tip_00123456"),
    ).toBeNull();
    warnSpy.mockRestore();
  });

  it("enforces fail-safe 503 config, validation 400, and guest_id IDOR check on tip API routes", async () => {
    const db = createSqliteD1Adapter();
    const disabledRes = await app.request(
      "/api/stripe/tip-config",
      {},
      {
        DB: db,
        TIPPING_ENABLED: "false",
      },
    );
    expect(disabledRes.status).toBe(200);
    expect(await disabledRes.json()).toEqual({ enabled: false });

    const unconfiguredCheckout = await app.request(
      "/api/stripe/tip-checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost",
        },
        body: JSON.stringify({ amountJpy: 500, cheerTag: "none" }),
      },
      { DB: db, TIPPING_ENABLED: "false" },
    );
    expect(unconfiguredCheckout.status).toBe(503);

    const invalidAmount = await app.request(
      "/api/stripe/tip-checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost",
        },
        body: JSON.stringify({ amountJpy: 123, cheerTag: "none" }),
      },
      {
        DB: db,
        TIPPING_ENABLED: "true",
        STRIPE_SECRET_KEY: "sk_test_dummy",
        STRIPE_WEBHOOK_SECRET: "whsec_dummy",
      },
    );
    expect(invalidAmount.status).toBe(400);

    // Seed two guests and a tip owned by guest-owner.
    const ownerToken = "owner-token-value-123456";
    const otherToken = "other-token-value-123456";
    await createGuestWithTokenHash(
      db,
      "guest-owner",
      await hashGuestToken(ownerToken),
    );
    await createGuestWithTokenHash(
      db,
      "guest-other",
      await hashGuestToken(otherToken),
    );
    await createD1BillingStore(db).recordCompletedTipEvent?.({
      stripeSessionId: "cs_test_owner_tip_9999",
      guestId: "guest-owner",
      amountJpy: 1000,
      roleId: "whyly-tutor",
      cheerTag: "thank_you",
    });

    const otherCookie = await signGuestToken(otherToken, TEST_SESSION_SECRET);
    const idorRes = await app.request(
      "/api/stripe/tip-status?session_id=cs_test_owner_tip_9999",
      {
        headers: { Cookie: `rt_guest=${otherCookie}` },
      },
      { DB: db, SESSION_SECRET: TEST_SESSION_SECRET },
    );
    expect(idorRes.status).toBe(200);
    expect(await idorRes.json()).toEqual({ status: "pending" });

    const ownerCookie = await signGuestToken(ownerToken, TEST_SESSION_SECRET);
    const ownerRes = await app.request(
      "/api/stripe/tip-status?session_id=cs_test_owner_tip_9999",
      {
        headers: { Cookie: `rt_guest=${ownerCookie}` },
      },
      { DB: db, SESSION_SECRET: TEST_SESSION_SECRET },
    );
    expect(ownerRes.status).toBe(200);
    expect(await ownerRes.json()).toEqual({
      status: "completed",
      amountJpy: 1000,
      cheerTag: "thank_you",
    });
  });
});
