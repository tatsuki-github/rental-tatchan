import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateTicketCode } from "../shared/direct-ticket.ts";
import { createGuestWithTokenHash } from "./billing-repository.ts";
import {
  createD1BillingStore,
  handleStripeWebhookEvent,
} from "./billing-service.ts";
import { createSqliteD1Adapter } from "./d1-test-helper.ts";
import {
  attachStripeSessionToTicket,
  cleanupExpiredDirectTickets,
  createPendingDirectTicket,
  findTicketByCodeHash,
  listTicketsForAdmin,
  listTicketsForGuest,
  saveAdminReplyToTicket,
} from "./direct-ticket-repository.ts";
import {
  buildGuestCookieHeader,
  hashGuestToken,
  hashTicketCode,
  signGuestToken,
} from "./guest-auth.ts";
import app, { resetRateLimitStore } from "./index.ts";

const TEST_SESSION_SECRET = "test-session-secret-0123456789abcdef";
const TEST_ADMIN_SECRET = "admin-secret-0123456789abcdef-very-strong";

function makeDirectTicketWebhookEvent(
  eventId: string,
  ticketId: string,
  overrides: Partial<Stripe.Checkout.Session> = {},
): Stripe.Event {
  return {
    id: eventId,
    object: "event",
    type: "checkout.session.completed",
    created: Math.floor(Date.parse("2026-12-31T00:00:00.000Z") / 1000),
    data: {
      object: {
        id: `cs_test_${eventId}`,
        object: "checkout.session",
        mode: "payment",
        payment_status: "paid",
        currency: "jpy",
        amount_total: 100,
        metadata: {
          source: "rental-tatchan",
          payment_kind: "direct_ticket",
          ticket_id: ticketId,
        },
        ...overrides,
      } as Stripe.Checkout.Session,
    },
  } as unknown as Stripe.Event;
}

async function makeSignedCookie(rawToken: string): Promise<string> {
  const signed = await signGuestToken(rawToken, TEST_SESSION_SECRET);
  return buildGuestCookieHeader(signed, false).split(";")[0] ?? "";
}

describe("paid in-app direct consultation tickets (¥100)", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("handles pending -> webhook paid -> owner reply -> IDOR isolation -> code lookup -> 30d cleanup", async () => {
    const db = createSqliteD1Adapter();
    const guestAToken = "guest-a-token-0123456789";
    const guestBToken = "guest-b-token-0123456789";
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

    const code = generateTicketCode();
    const codeHash = await hashTicketCode(code);
    const createdAt = new Date("2026-12-31T00:00:00.000Z");

    await createPendingDirectTicket(db, {
      id: "ticket-0001",
      ticketCodeHash: codeHash,
      guestId: "guest-a",
      topic: "running",
      replyStyle: "quick_conclusion",
      questionText: "10kmレース2週間前の1000m本数を相談したいです。",
      now: createdAt,
    });
    await attachStripeSessionToTicket(db, "ticket-0001", "cs_test_evt_dt_1");

    // Unpaid draft must not appear in guest's paid list or admin inbox.
    expect(await listTicketsForGuest(db, "guest-a")).toHaveLength(0);
    expect(await listTicketsForAdmin(db)).toHaveLength(0);

    const onOpsAlert = vi.fn().mockResolvedValue(undefined);
    await handleStripeWebhookEvent({
      store: createD1BillingStore(db),
      gateway: {
        createCustomer: vi.fn(),
        createCheckoutSession: vi.fn(),
        createPortalSession: vi.fn(),
        retrieveSubscription: vi.fn(),
      },
      event: makeDirectTicketWebhookEvent("evt_dt_1", "ticket-0001"),
      onOpsAlert,
    });

    expect(onOpsAlert).toHaveBeenCalledWith({
      kind: "stripe_direct_ticket_paid",
      status: "active",
      amountJpy: 100,
    });

    // Duplicate webhook must not resend ops alert or overwrite state.
    await handleStripeWebhookEvent({
      store: createD1BillingStore(db),
      gateway: {
        createCustomer: vi.fn(),
        createCheckoutSession: vi.fn(),
        createPortalSession: vi.fn(),
        retrieveSubscription: vi.fn(),
      },
      event: makeDirectTicketWebhookEvent("evt_dt_1", "ticket-0001"),
      onOpsAlert,
    });
    expect(onOpsAlert).toHaveBeenCalledTimes(1);

    // Guest A sees ticket; Guest B cannot (IDOR prevention).
    const cookieA = await makeSignedCookie(guestAToken);
    const cookieB = await makeSignedCookie(guestBToken);
    const env = {
      DB: db,
      SESSION_SECRET: TEST_SESSION_SECRET,
      ADMIN_SECRET: TEST_ADMIN_SECRET,
    };

    const mineA = await app.request(
      "/api/direct-tickets/mine",
      { headers: { Cookie: cookieA } },
      env,
    );
    expect(mineA.status).toBe(200);
    const bodyA = (await mineA.json()) as {
      tickets: { id: string; status: string }[];
    };
    expect(bodyA.tickets).toHaveLength(1);
    expect(bodyA.tickets[0]?.status).toBe("open");

    const mineB = await app.request(
      "/api/direct-tickets/mine",
      { headers: { Cookie: cookieB } },
      env,
    );
    const bodyB = (await mineB.json()) as { tickets: unknown[] };
    expect(bodyB.tickets).toHaveLength(0);

    // Admin replies via Bearer secret.
    const adminReply = await app.request(
      "/api/admin/direct-tickets/ticket-0001/reply",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost",
          Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        },
        body: JSON.stringify({
          replyText: "結論：疲労が残っているので4本で十分です。",
        }),
      },
      env,
    );
    expect(adminReply.status).toBe(200);

    // Code lookup returns the replied ticket cleanly.
    const lookupRes = await app.request(
      "/api/direct-tickets/lookup",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost",
        },
        body: JSON.stringify({ ticketCode: code.toLowerCase() }),
      },
      env,
    );
    expect(lookupRes.status).toBe(200);
    const lookupBody = (await lookupRes.json()) as {
      ticket: { status: string; replyText: string };
    };
    expect(lookupBody.ticket.status).toBe("replied");
    expect(lookupBody.ticket.replyText).toContain("4本で十分");

    // 29 days later: still retained; 31 days later: physically deleted.
    const day29Ms = Date.parse("2027-01-29T00:00:00.000Z");
    const day31Ms = Date.parse("2027-01-31T00:00:00.000Z");
    expect(await cleanupExpiredDirectTickets(db, day29Ms)).toBe(0);
    expect(await cleanupExpiredDirectTickets(db, day31Ms)).toBe(1);
    expect(await findTicketByCodeHash(db, codeHash)).toBeNull();
  });

  it("enforces default-deny admin auth (503 unset, 401 wrong bearer) and flag/amount guards", async () => {
    const db = createSqliteD1Adapter();

    // Admin unset => 503 default deny.
    const unsetRes = await app.request(
      "/api/admin/direct-tickets",
      { headers: { Authorization: `Bearer ${TEST_ADMIN_SECRET}` } },
      { DB: db },
    );
    expect(unsetRes.status).toBe(503);

    // Wrong token => 401.
    const badAuthRes = await app.request(
      "/api/admin/direct-tickets",
      { headers: { Authorization: "Bearer wrong-token-value" } },
      { DB: db, ADMIN_SECRET: TEST_ADMIN_SECRET },
    );
    expect(badAuthRes.status).toBe(401);

    // Checkout disabled when DIRECT_CHAT_ENABLED is false => 503.
    const disabledRes = await app.request(
      "/api/direct-tickets/checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost",
        },
        body: JSON.stringify({
          topic: "running",
          replyStyle: "quick_conclusion",
          questionText: "テスト相談です。",
        }),
      },
      { DB: db, DIRECT_CHAT_ENABLED: "false" },
    );
    expect(disabledRes.status).toBe(503);

    // Wrong webhook amount must not mark ticket paid.
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const codeHash = await hashTicketCode(generateTicketCode());
    await createPendingDirectTicket(db, {
      id: "ticket-bad-amt",
      ticketCodeHash: codeHash,
      guestId: null,
      topic: "other",
      replyStyle: "gentle_thoughts",
      questionText: "金額チェックの相談です。",
    });
    await handleStripeWebhookEvent({
      store: createD1BillingStore(db),
      gateway: {
        createCustomer: vi.fn(),
        createCheckoutSession: vi.fn(),
        createPortalSession: vi.fn(),
        retrieveSubscription: vi.fn(),
      },
      event: makeDirectTicketWebhookEvent("evt_bad_amt", "ticket-bad-amt", {
        amount_total: 50,
      }),
    });
    expect((await findTicketByCodeHash(db, codeHash))?.status).toBe(
      "pending_payment",
    );
    expect(
      await saveAdminReplyToTicket(db, {
        ticketId: "ticket-bad-amt",
        replyText: "should not reply",
      }),
    ).toBeNull();
    warnSpy.mockRestore();
  });
});
