import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import {
  claimDirectRequest,
  cleanupExpiredOperationalRows,
  consumeDailyUsage,
  createGuestWithTokenHash,
  deletePendingDirectRequest,
  getStoredSubscriptionSummary,
  releaseDailyUsage,
  updateDirectRequestStatus,
} from "./billing-repository.ts";
import {
  BillingError,
  type BillingStripeGateway,
  createD1BillingStore,
  handleStripeWebhookEvent,
  startCheckoutSession,
  startPortalSession,
} from "./billing-service.ts";
import { createSqliteD1Adapter } from "./d1-test-helper.ts";

describe("billing-repository & billing-service (in-memory D1 double)", () => {
  it("enforces atomic daily usage cap, refund release, and direct_requests idempotency", async () => {
    const db = createSqliteD1Adapter();
    await createGuestWithTokenHash(db, "g-1", "tok-hash-1");

    const r1 = await consumeDailyUsage(
      db,
      "ai:2026-12-29:g:g-1",
      2,
      "2026-12-30T00:00:00.000Z",
    );
    const r2 = await consumeDailyUsage(
      db,
      "ai:2026-12-29:g:g-1",
      2,
      "2026-12-30T00:00:00.000Z",
    );
    const r3 = await consumeDailyUsage(
      db,
      "ai:2026-12-29:g:g-1",
      2,
      "2026-12-30T00:00:00.000Z",
    );
    expect(r1).toEqual({ allowed: true, count: 1 });
    expect(r2).toEqual({ allowed: true, count: 2 });
    expect(r3).toEqual({ allowed: false, count: 2 });

    await releaseDailyUsage(db, "ai:2026-12-29:g:g-1");
    const r4 = await consumeDailyUsage(
      db,
      "ai:2026-12-29:g:g-1",
      2,
      "2026-12-30T00:00:00.000Z",
    );
    expect(r4).toEqual({ allowed: true, count: 2 });

    const c1 = await claimDirectRequest(db, {
      id: "REQ-1",
      idempotencyKeyHash: "hash-1",
      guestId: "g-1",
      roleId: "running-coach",
      requestKind: "coaching",
    });
    const c2 = await claimDirectRequest(db, {
      id: "REQ-2",
      idempotencyKeyHash: "hash-1",
      guestId: "g-1",
      roleId: "running-coach",
      requestKind: "coaching",
    });
    expect(c1.claimed).toBe(true);
    expect(c2).toEqual({
      claimed: false,
      existingId: "REQ-1",
      existingStatus: "pending",
    });
    await deletePendingDirectRequest(db, "REQ-1");
    const c3 = await claimDirectRequest(db, {
      id: "REQ-3",
      idempotencyKeyHash: "hash-1",
      guestId: "g-1",
      roleId: "running-coach",
      requestKind: "coaching",
    });
    expect(c3.claimed).toBe(true);
    await updateDirectRequestStatus(db, "REQ-3", "sent");
  });

  it("prevents double-checkout, preserves active plan across multi-subscriptions, and handles webhook dedup/release", async () => {
    const db = createSqliteD1Adapter();
    await createGuestWithTokenHash(db, "guest-1", "tok-1");
    const store = createD1BillingStore(db);

    const gateway: BillingStripeGateway = {
      createCustomer: vi.fn().mockResolvedValue("cus_123"),
      createCheckoutSession: vi
        .fn()
        .mockResolvedValue("https://checkout.stripe.com/session_1"),
      createPortalSession: vi
        .fn()
        .mockResolvedValue("https://billing.stripe.com/portal_1"),
      retrieveSubscription: vi.fn().mockResolvedValue({
        id: "sub_active",
        customerId: "cus_123",
        priceId: "price_480",
        status: "active",
        currentPeriodEnd: "2027-01-29T00:00:00.000Z",
        cancelAtPeriodEnd: false,
        metadataGuestId: "guest-1",
      }),
    };

    const checkoutUrl = await startCheckoutSession({
      store,
      gateway,
      guestId: "guest-1",
      priceId: "price_480",
      appOrigin: "https://rental.tatchan.app",
      returnPath: "https://evil.example/",
    });
    expect(checkoutUrl).toBe("https://checkout.stripe.com/session_1");
    expect(gateway.createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        cancelUrl: "https://rental.tatchan.app/pricing",
      }),
    );

    const portalUrl = await startPortalSession({
      store,
      gateway,
      guestId: "guest-1",
      appOrigin: "https://rental.tatchan.app",
    });
    expect(portalUrl).toBe("https://billing.stripe.com/portal_1");

    const completedEvent = {
      id: "evt_1",
      created: 1798500000,
      type: "checkout.session.completed",
      data: {
        object: {
          subscription: "sub_active",
          client_reference_id: "guest-1",
          consent: { terms_of_service: "accepted" },
        },
      },
    } as unknown as Stripe.Event;

    const first = await handleStripeWebhookEvent({
      store,
      gateway,
      event: completedEvent,
      expectedPriceId: "price_480",
    });
    const dup = await handleStripeWebhookEvent({
      store,
      gateway,
      event: completedEvent,
      expectedPriceId: "price_480",
    });
    expect(first).toEqual({
      handled: true,
      duplicate: false,
      eventType: "checkout.session.completed",
    });
    expect(dup).toEqual({
      handled: false,
      duplicate: true,
      eventType: "checkout.session.completed",
    });

    // Reject duplicate checkout with 409 when an actionable subscription already exists.
    await expect(
      startCheckoutSession({
        store,
        gateway,
        guestId: "guest-1",
        priceId: "price_480",
        appOrigin: "https://rental.tatchan.app",
      }),
    ).rejects.toThrow(BillingError);

    // Updating a second canceled subscription MUST NOT clobber active plan_tier or summary priority.
    vi.mocked(gateway.retrieveSubscription).mockResolvedValueOnce({
      id: "sub_old_canceled",
      customerId: "cus_123",
      priceId: "price_480",
      status: "canceled",
      currentPeriodEnd: "2026-12-01T00:00:00.000Z",
      cancelAtPeriodEnd: true,
      metadataGuestId: "guest-1",
    });
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: {
        id: "evt_old",
        type: "customer.subscription.deleted",
        data: { object: { id: "sub_old_canceled" } },
      } as unknown as Stripe.Event,
      expectedPriceId: "price_480",
    });
    expect(await getStoredSubscriptionSummary(db, "guest-1")).toEqual({
      planTier: "plus",
      status: "active",
      currentPeriodEnd: "2027-01-29T00:00:00.000Z",
      cancelAtPeriodEnd: false,
    });

    // Unexpected or empty price ID is ignored safely without mutating entitlements.
    vi.mocked(gateway.retrieveSubscription).mockResolvedValueOnce({
      id: "sub_other_product",
      customerId: "cus_123",
      priceId: "price_wrong",
      status: "active",
      currentPeriodEnd: "2027-02-28T00:00:00.000Z",
      cancelAtPeriodEnd: false,
      metadataGuestId: "guest-1",
    });
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: {
        id: "evt_wrong_price",
        type: "customer.subscription.created",
        data: { object: { id: "sub_other_product" } },
      } as unknown as Stripe.Event,
      expectedPriceId: "price_480",
    });

    vi.mocked(gateway.retrieveSubscription).mockResolvedValueOnce({
      id: "sub_empty_price",
      customerId: "cus_123",
      priceId: "",
      status: "active",
      currentPeriodEnd: "2027-02-28T00:00:00.000Z",
      cancelAtPeriodEnd: false,
      metadataGuestId: "guest-1",
    });
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: {
        id: "evt_empty_price",
        type: "customer.subscription.created",
        data: { object: { id: "sub_empty_price" } },
      } as unknown as Stripe.Event,
      expectedPriceId: "price_480",
    });
    expect(await getStoredSubscriptionSummary(db, "guest-1")).toEqual({
      planTier: "plus",
      status: "active",
      currentPeriodEnd: "2027-01-29T00:00:00.000Z",
      cancelAtPeriodEnd: false,
    });

    // Release event claim on transient error so retry succeeds.
    vi.mocked(gateway.retrieveSubscription).mockRejectedValueOnce(
      new Error("TEMP_DOWN"),
    );
    const failEvent = {
      id: "evt_2",
      type: "customer.subscription.updated",
      data: { object: { id: "sub_active" } },
    } as unknown as Stripe.Event;
    await expect(
      handleStripeWebhookEvent({ store, gateway, event: failEvent }),
    ).rejects.toThrow("TEMP_DOWN");

    vi.mocked(gateway.retrieveSubscription).mockResolvedValueOnce({
      id: "sub_active",
      customerId: "cus_123",
      priceId: "price_480",
      status: "canceled",
      currentPeriodEnd: "2027-01-29T00:00:00.000Z",
      cancelAtPeriodEnd: true,
      metadataGuestId: "guest-1",
    });
    const retry = await handleStripeWebhookEvent({
      store,
      gateway,
      event: failEvent,
    });
    expect(retry.handled).toBe(true);
    expect(await getStoredSubscriptionSummary(db, "guest-1")).toMatchObject({
      planTier: "free",
      status: "canceled",
      cancelAtPeriodEnd: true,
    });
  });

  it("fires best-effort ops alerts on checkout/deleted/payment_failed and cleans up expired rows", async () => {
    const db = createSqliteD1Adapter();
    await createGuestWithTokenHash(db, "guest-alert", "tok-alert");
    const store = createD1BillingStore(db);
    const onOpsAlert = vi
      .fn()
      .mockRejectedValueOnce(new Error("ALERT_TEMP_FAIL"))
      .mockResolvedValue(undefined);

    const gateway: BillingStripeGateway = {
      createCustomer: vi.fn().mockResolvedValue("cus_alert"),
      createCheckoutSession: vi
        .fn()
        .mockResolvedValue("https://checkout.stripe.com/x"),
      createPortalSession: vi
        .fn()
        .mockResolvedValue("https://billing.stripe.com/x"),
      retrieveSubscription: vi.fn().mockResolvedValue({
        id: "sub_alert",
        customerId: "cus_alert",
        priceId: "price_480",
        status: "active",
        currentPeriodEnd: "2027-02-01T00:00:00.000Z",
        cancelAtPeriodEnd: false,
        metadataGuestId: "guest-alert",
      }),
    };

    await handleStripeWebhookEvent({
      store,
      gateway,
      event: {
        id: "evt_alert_1",
        type: "checkout.session.completed",
        data: {
          object: {
            subscription: "sub_alert",
            client_reference_id: "guest-alert",
          },
        },
      } as unknown as Stripe.Event,
      expectedPriceId: "price_480",
      onOpsAlert,
    });

    vi.mocked(gateway.retrieveSubscription).mockResolvedValueOnce({
      id: "sub_alert",
      customerId: "cus_alert",
      priceId: "price_480",
      status: "canceled",
      currentPeriodEnd: "2027-02-01T00:00:00.000Z",
      cancelAtPeriodEnd: true,
      metadataGuestId: "guest-alert",
    });
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: {
        id: "evt_alert_2",
        type: "customer.subscription.deleted",
        data: { object: { id: "sub_alert" } },
      } as unknown as Stripe.Event,
      expectedPriceId: "price_480",
      onOpsAlert,
    });

    vi.mocked(gateway.retrieveSubscription).mockResolvedValueOnce({
      id: "sub_alert",
      customerId: "cus_alert",
      priceId: "price_480",
      status: "past_due",
      currentPeriodEnd: "2027-02-01T00:00:00.000Z",
      cancelAtPeriodEnd: false,
      metadataGuestId: "guest-alert",
    });
    await handleStripeWebhookEvent({
      store,
      gateway,
      event: {
        id: "evt_alert_3",
        type: "invoice.payment_failed",
        data: {
          object: {
            parent: { subscription_details: { subscription: "sub_alert" } },
          },
        },
      } as unknown as Stripe.Event,
      expectedPriceId: "price_480",
      onOpsAlert,
    });

    expect(onOpsAlert).toHaveBeenNthCalledWith(1, {
      kind: "stripe_checkout_synced",
      status: "active",
    });
    expect(onOpsAlert).toHaveBeenNthCalledWith(2, {
      kind: "stripe_subscription_deleted",
      status: "canceled",
    });
    expect(onOpsAlert).toHaveBeenNthCalledWith(3, {
      kind: "stripe_invoice_payment_failed",
      status: "past_due",
    });

    await consumeDailyUsage(db, "ai:old", 3, "2026-01-01T00:00:00.000Z");
    await consumeDailyUsage(db, "ai:fresh", 3, "2027-12-31T00:00:00.000Z");
    await claimDirectRequest(db, {
      id: "REQ-OLD",
      idempotencyKeyHash: "hash-old",
      guestId: null,
      roleId: "running-coach",
      requestKind: "coaching",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    await claimDirectRequest(db, {
      id: "REQ-NEW",
      idempotencyKeyHash: "hash-new",
      guestId: null,
      roleId: "running-coach",
      requestKind: "coaching",
      createdAt: "2026-12-20T00:00:00.000Z",
    });

    const cleaned = await cleanupExpiredOperationalRows(
      db,
      Date.parse("2026-12-29T12:00:00.000Z"),
      90,
    );
    expect(cleaned).toEqual({
      usageCounters: 1,
      webhookEvents: 0,
      directRequests: 1,
    });
  });
});
