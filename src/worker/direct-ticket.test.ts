import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DIRECT_TICKET_PRICE_JPY } from "../shared/direct-ticket.ts";
import { createGuestWithTokenHash } from "./billing-repository.ts";
import {
  type BillingStripeGateway,
  createD1BillingStore,
  handleStripeWebhookEvent,
} from "./billing-service.ts";
import { createSqliteD1Adapter } from "./d1-test-helper.ts";
import {
  createPendingDirectTicket,
  listTicketsForGuest,
} from "./direct-ticket-repository.ts";
import { hashGuestToken, hashTicketCode } from "./guest-auth.ts";
import app, {
  type WorkerEnv,
  handleScheduled,
  resetRateLimitStore,
} from "./index.ts";

const TEST_SESSION_SECRET = "test-session-secret-0123456789abcdef";
const TEST_ADMIN_SECRET = "test-admin-secret-0123456789abcdefghij";

function makeStubGateway(): BillingStripeGateway {
  return {
    createCustomer: vi.fn(),
    createCheckoutSession: vi.fn(),
    createPassCheckoutSession: vi.fn(),
    createTipCheckoutSession: vi.fn(),
    createDirectTicketCheckoutSession: vi.fn(),
    createPortalSession: vi.fn(),
    retrieveSubscription: vi.fn(),
  };
}

function makeDirectTicketWebhookEvent(
  eventId: string,
  sessionOverrides: Partial<Stripe.Checkout.Session>,
): Stripe.Event {
  return {
    id: eventId,
    object: "event",
    type: "checkout.session.completed",
    created: 1_767_225_600,
    data: {
      object: {
        id: "cs_test_direct_001",
        object: "checkout.session",
        mode: "payment",
        payment_status: "paid",
        currency: "jpy",
        amount_total: DIRECT_TICKET_PRICE_JPY,
        metadata: {
          payment_kind: "direct_ticket",
          ticket_id: "ticket-001",
        },
        ...sessionOverrides,
      },
    },
  } as unknown as Stripe.Event;
}

function makeEnv(
  db: ReturnType<typeof createSqliteD1Adapter>,
  overrides: Partial<WorkerEnv> = {},
): WorkerEnv {
  return {
    DB: db,
    SESSION_SECRET: TEST_SESSION_SECRET,
    STRIPE_SECRET_KEY: "sk_test_dummy",
    STRIPE_WEBHOOK_SECRET: "whsec_test_dummy",
    STRIPE_PRICE_ID: "price_test_dummy",
    DIRECT_CHAT_ENABLED: "true",
    ADMIN_SECRET: TEST_ADMIN_SECRET,
    APP_ORIGIN: "https://tatchan.app",
    ...overrides,
  };
}

beforeEach(() => {
  resetRateLimitStore();
});

describe("direct-ticket worker API and lifecycle", () => {
  it("reports disabled config and blocks checkout with 503 when kill switch is off", async () => {
    const db = createSqliteD1Adapter();
    const env = makeEnv(db, { DIRECT_CHAT_ENABLED: "false" });

    const cfgRes = await app.request(
      "https://tatchan.app/api/direct-tickets/config",
      undefined,
      env,
    );
    expect(cfgRes.status).toBe(200);
    expect(await cfgRes.json()).toEqual({ enabled: false });

    const checkoutRes = await app.request(
      "https://tatchan.app/api/direct-tickets/checkout",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "other",
          replyStyle: "quick_conclusion",
          questionText: "10kmの練習配分を教えてください",
        }),
      },
      env,
    );
    expect(checkoutRes.status).toBe(503);
  });

  it("handles webhook payment -> idempotency -> wrong amount rejection -> guest isolation -> code lookup -> admin reply -> 30d cleanup", async () => {
    const db = createSqliteD1Adapter();
    const env = makeEnv(db);
    const store = createD1BillingStore(db);
    const gateway = makeStubGateway();

    const guestAToken = "guest-a-token-value";
    const guestBToken = "guest-b-token-value";
    await createGuestWithTokenHash(
      db,
      "guest-a",
      await hashGuestToken(guestAToken),
    );
    await createGuestWithTokenHash(
      db,
      "guest-b",
      await hashGuestToken(guestBToken),
    );

    const ticketCode = "DT-ABCD-2345";
    const now = new Date("2027-01-01T00:00:00.000Z");
    await createPendingDirectTicket(db, {
      id: "ticket-001",
      ticketCodeHash: await hashTicketCode(ticketCode),
      guestId: "guest-a",
      topic: "running",
      replyStyle: "step_by_step",
      questionText: "10km 34分切りで重要な練習を教えてください",
      now,
    });

    // Wrong amount webhook must NOT mark ticket paid.
    const wrongAmountRes = await handleStripeWebhookEvent({
      store,
      gateway,
      event: makeDirectTicketWebhookEvent("evt_wrong_amount", {
        id: "cs_wrong",
        amount_total: 50,
      }),
    });
    expect(wrongAmountRes.handled).toBe(true);
    expect(await listTicketsForGuest(db, "guest-a")).toHaveLength(0);

    // Valid ¥100 webhook marks ticket open.
    const onOpsAlert = vi.fn().mockResolvedValue(undefined);
    const paidRes = await handleStripeWebhookEvent({
      store,
      gateway,
      event: makeDirectTicketWebhookEvent("evt_paid_ok", {
        id: "cs_ok_100",
        amount_total: DIRECT_TICKET_PRICE_JPY,
      }),
      onOpsAlert,
    });
    expect(paidRes).toEqual({
      handled: true,
      duplicate: false,
      eventType: "checkout.session.completed",
    });
    expect(onOpsAlert).toHaveBeenCalledTimes(1);

    // Duplicate webhook is idempotent.
    const dupRes = await handleStripeWebhookEvent({
      store,
      gateway,
      event: makeDirectTicketWebhookEvent("evt_paid_ok", {
        id: "cs_ok_100",
        amount_total: DIRECT_TICKET_PRICE_JPY,
      }),
      onOpsAlert,
    });
    expect(dupRes.duplicate).toBe(true);
    expect(onOpsAlert).toHaveBeenCalledTimes(1);

    // Guest isolation: guest-b cannot see guest-a's ticket.
    expect(await listTicketsForGuest(db, "guest-a")).toHaveLength(1);
    expect(await listTicketsForGuest(db, "guest-b")).toHaveLength(0);

    // Lookup by normalized code (lowercase, no hyphens).
    const lookupRes = await app.request(
      "https://tatchan.app/api/direct-tickets/lookup",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketCode: "dt abcd2345" }),
      },
      env,
    );
    expect(lookupRes.status).toBe(200);
    const lookupBody = (await lookupRes.json()) as {
      readonly ticket: { readonly status: string; readonly id: string };
    };
    expect(lookupBody.ticket.id).toBe("ticket-001");
    expect(lookupBody.ticket.status).toBe("open");

    // Admin default-deny checks: unset -> 503, wrong bearer -> 401.
    const unsetAdminRes = await app.request(
      "https://tatchan.app/api/admin/direct-tickets",
      undefined,
      makeEnv(db, { ADMIN_SECRET: "" }),
    );
    expect(unsetAdminRes.status).toBe(503);

    const wrongAdminRes = await app.request(
      "https://tatchan.app/api/admin/direct-tickets",
      { headers: { Authorization: "Bearer wrong-secret-0123456789abcdefgh" } },
      env,
    );
    expect(wrongAdminRes.status).toBe(401);

    // Authorized admin lists and replies.
    const listAdminRes = await app.request(
      "https://tatchan.app/api/admin/direct-tickets",
      { headers: { Authorization: `Bearer ${TEST_ADMIN_SECRET}` } },
      env,
    );
    expect(listAdminRes.status).toBe(200);
    const listBody = (await listAdminRes.json()) as {
      readonly tickets: readonly { readonly id: string }[];
    };
    expect(listBody.tickets.map((t) => t.id)).toEqual(["ticket-001"]);

    const replyRes = await app.request(
      "https://tatchan.app/api/admin/direct-tickets/ticket-001/reply",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        },
        body: JSON.stringify({
          replyText: "週1回の1000m×5とロングランの2本柱がおすすめです。",
        }),
      },
      env,
    );
    expect(replyRes.status).toBe(200);
    const replyBody = (await replyRes.json()) as {
      readonly ticket: { readonly status: string; readonly replyText: string };
    };
    expect(replyBody.ticket.status).toBe("replied");
    expect(replyBody.ticket.replyText).toContain("1000m×5");

    // Scheduled cleanup deletes expired tickets (>30 days).
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2027-02-05T00:00:00.000Z"));
      await handleScheduled(null, env);
    } finally {
      vi.useRealTimers();
    }

    const afterCleanupLookup = await app.request(
      "https://tatchan.app/api/direct-tickets/lookup",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketCode }),
      },
      env,
    );
    expect(afterCleanupLookup.status).toBe(404);
  });
});
