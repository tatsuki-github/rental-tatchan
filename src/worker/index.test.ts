import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app, {
  applyDocumentSecurityHeaders,
  resetRateLimitStore,
} from "./index.ts";

beforeEach(() => {
  resetRateLimitStore();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Worker API", () => {
  it("GET /api/health returns service status and ISO timestamp", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      service: string;
      timestamp: string;
    };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("tatchan-bot");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns 404 for removed legacy shift and contact API endpoints with API security headers", async () => {
    const getShifts = await app.request("/api/shifts");
    expect(getShifts.status).toBe(404);
    expect(getShifts.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(getShifts.headers.get("X-Frame-Options")).toBe("DENY");
    expect(getShifts.headers.get("Content-Security-Policy")).toContain(
      "default-src 'none'",
    );
    expect(getShifts.headers.get("Cross-Origin-Resource-Policy")).toBe(
      "same-origin",
    );

    const unknownApi = await app.request("/api/does-not-exist");
    expect(unknownApi.status).toBe(404);
    expect(unknownApi.headers.get("X-Content-Type-Options")).toBe("nosniff");

    for (const path of [
      "/api/shifts/running-coach",
      "/api/shifts/whyly-tutor",
      "/api/shifts/automation-engineer",
      "/api/shifts/life-counselor",
      "/api/contact",
    ]) {
      const res = await app.request(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      expect(res.status).toBe(404);
    }
  });

  it("enforces Cloudflare RateLimit bindings with error fallback and sheds /api/chat when GLOBAL_AI_RATE_LIMITER trips", async () => {
    const blocked = await app.request(
      "/api/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "火星の気温は？", history: [] }),
      },
      {
        SHIFT_RATE_LIMITER: {
          limit: async () => ({ success: false }),
        },
      },
    );
    expect(blocked.status).toBe(429);

    const fallbackAllowed = await app.request(
      "/api/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "火星の気温は？", history: [] }),
      },
      {
        SHIFT_RATE_LIMITER: {
          limit: async () => {
            throw new Error("limiter down");
          },
        },
      },
    );
    expect(fallbackAllowed.status).toBe(200);

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const shedRes = await app.request(
      "/api/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "AIや仕組み化はどんな考え方で使っている？",
          history: [],
        }),
      },
      {
        GEMINI_API_KEY: "test-gemini-key",
        GLOBAL_AI_RATE_LIMITER: {
          limit: async () => ({ success: false }),
        },
      },
    );
    expect(shedRes.status).toBe(200);
    const shedBody = (await shedRes.json()) as { mode: string };
    expect(shedBody.mode).toBe("rule_based");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("blocks cross-site POSTs (403), non-JSON (415), invalid JSON (400), and oversized bodies (413) on /api/chat and /api/events", async () => {
    for (const path of ["/api/chat", "/api/events"]) {
      const crossSite = await app.request(path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.example",
        },
        body: "{}",
      });
      expect(crossSite.status).toBe(403);

      const badType = await app.request(path, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "{}",
      });
      expect(badType.status).toBe(415);
    }

    const badJson = await app.request("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad",
    });
    expect(badJson.status).toBe(400);

    const oversizedChat = await app.request("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "あ".repeat(4000) }),
    });
    expect(oversizedChat.status).toBe(413);
  });

  it("logs zero-PII bot_chat_completed on /api/chat and isolates rate limits by IPv6 /64 prefix", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const secretQuestion = "AIや仕組み化の秘密の質問テスト";

    const res = await app.request("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "2001:db8:abcd:0012::1",
        "x-forwarded-for": "198.51.100.1",
      },
      body: JSON.stringify({ question: secretQuestion, history: [] }),
    });
    expect(res.status).toBe(200);

    const chatLogs = infoSpy.mock.calls
      .map((call) => String(call[0]))
      .filter((line) => line.includes("bot_chat_completed"));
    expect(chatLogs.length).toBeGreaterThan(0);
    expect(chatLogs[0]).not.toContain(secretQuestion);

    // Next 9 requests from same /64 prefix succeed, 11th is rate-limited even with rotated IID & spoofed XFF.
    for (let i = 2; i <= 10; i += 1) {
      const ok = await app.request("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": `2001:db8:abcd:0012::${i}`,
          "x-forwarded-for": `198.51.100.${i}`,
        },
        body: JSON.stringify({ question: "火星の気温は？", history: [] }),
      });
      expect(ok.status).toBe(200);
    }

    const limited = await app.request("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "2001:db8:abcd:0012::99",
        "x-forwarded-for": "198.51.100.99",
      },
      body: JSON.stringify({ question: "火星の気温は？", history: [] }),
    });
    expect(limited.status).toBe(429);
  });

  it("POST /api/events logs stripped allow-listed bot telemetry and enforces 60/10min rate limit", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const sessionId = "550e8400-e29b-41d4-a716-446655440000";

    const okRes = await app.request("/api/events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.55",
      },
      body: JSON.stringify({
        schemaVersion: 1,
        event: "bot_chat_completed",
        sessionId,
        mode: "rule_based",
        confidence: "none",
        quotaExceeded: false,
        question: "ログに入れてはいけない質問本文",
      }),
    });
    expect(okRes.status).toBe(202);
    const logged = infoSpy.mock.calls
      .map((call) => String(call[0]))
      .find((line) => line.includes("client_telemetry"));
    expect(logged).toContain("bot_chat_completed");
    expect(logged).not.toContain("ログに入れてはいけない質問本文");

    // Multibyte UTF-8 exceeding 2KB (even with spoofed small Content-Length) returns 413.
    const multibytePayload = JSON.stringify({ pad: "あ".repeat(800) });
    const spoofedRes = await app.request("/api/events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": "10",
        "cf-connecting-ip": "203.0.113.57",
      },
      body: multibytePayload,
    });
    expect(spoofedRes.status).toBe(413);

    for (let i = 0; i < 60; i += 1) {
      const res = await app.request("/api/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.99",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          event: "bot_starter_clicked",
          sessionId,
          category: "running",
        }),
      });
      expect(res.status).toBe(202);
    }
    const rateLimitedEvent = await app.request("/api/events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.99",
      },
      body: JSON.stringify({
        schemaVersion: 1,
        event: "bot_starter_clicked",
        sessionId,
        category: "running",
      }),
    });
    expect(rateLimitedEvent.status).toBe(429);
  });

  it("protects /api/stripe/* routes, gates /api/sync/issue, validates signed webhooks, and refunds failed AI calls on /api/chat", async () => {
    const { createSqliteD1Adapter } = await import("./d1-test-helper.ts");
    const db = createSqliteD1Adapter();
    const sessionSecret = "test-session-secret-0123456789abcdef";
    const env = {
      DB: db,
      SESSION_SECRET: sessionSecret,
      STRIPE_SECRET_KEY: "sk_test_dummy",
      STRIPE_WEBHOOK_SECRET: "whsec_test_secret_12345",
      STRIPE_PRICE_ID: "price_dummy",
      BILLING_CHECKOUT_ENABLED: "false",
    };

    const sub = await app.request("/api/stripe/subscription", {}, env);
    expect(sub.status).toBe(200);
    expect(await sub.json()).toMatchObject({
      configured: false,
      syncConfigured: true,
      planTier: "free",
      dailyAiLimit: 3,
    });

    const checkoutDisabled = await app.request(
      "/api/stripe/checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.247",
        },
        body: JSON.stringify({ returnPath: "/pricing" }),
      },
      env,
    );
    expect(checkoutDisabled.status).toBe(503);

    const portalNoGuest = await app.request(
      "/api/stripe/portal",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.247",
        },
        body: JSON.stringify({ returnPath: "/pricing" }),
      },
      env,
    );
    expect(portalNoGuest.status).toBe(404);

    const webhookNoSig = await app.request(
      "/api/stripe/webhook",
      {
        method: "POST",
        headers: {
          Origin: "https://stripe.example",
          "Content-Type": "application/json",
        },
        body: "{}",
      },
      env,
    );
    expect(webhookNoSig.status).toBe(400);

    const webhookTooBig = await app.request(
      "/api/stripe/webhook",
      {
        method: "POST",
        headers: {
          "stripe-signature": "t=1,v1=abc",
          "Content-Type": "application/json",
        },
        body: "x".repeat(256 * 1024 + 16),
      },
      env,
    );
    expect(webhookTooBig.status).toBe(413);

    const { createStripeClient } = await import("./stripe-client.ts");
    const stripeHelper = createStripeClient("sk_test_dummy");
    const signedPayload = JSON.stringify({
      id: "evt_signed_noop",
      object: "event",
      type: "ping.noop",
      data: { object: {} },
    });
    const validSig = await stripeHelper.webhooks.generateTestHeaderStringAsync({
      payload: signedPayload,
      secret: env.STRIPE_WEBHOOK_SECRET,
      cryptoProvider: (
        await import("stripe")
      ).default.createSubtleCryptoProvider(),
    });
    const webhookSigned = await app.request(
      "/api/stripe/webhook",
      {
        method: "POST",
        headers: {
          "stripe-signature": validSig,
          "Content-Type": "application/json",
        },
        body: signedPayload,
      },
      env,
    );
    expect(webhookSigned.status).toBe(200);
    expect(await webhookSigned.json()).toMatchObject({
      received: true,
      duplicate: false,
      eventType: "ping.noop",
    });

    const anonIssue = await app.request(
      "/api/sync/issue",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.248",
        },
        body: "{}",
      },
      env,
    );
    expect(anonIssue.status).toBe(404);

    const {
      consumeDailyUsage,
      createGuestWithTokenHash,
      getDailyUsageCount,
      getUtcDateKey,
      getUtcNextDayIso,
      saveStripeCustomer,
    } = await import("./billing-repository.ts");
    const {
      generateGuestToken,
      hashGuestToken,
      hashRateLimitIdentifier,
      signGuestToken,
    } = await import("./guest-auth.ts");
    const guestToken = generateGuestToken();
    await createGuestWithTokenHash(
      db,
      "guest-sync-1",
      await hashGuestToken(guestToken),
    );
    await saveStripeCustomer(db, "guest-sync-1", "cus_sync_1");
    const signedCookie = await signGuestToken(guestToken, sessionSecret);

    const issueRes = await app.request(
      "/api/sync/issue",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `rt_guest=${encodeURIComponent(signedCookie)}`,
          "cf-connecting-ip": "203.0.113.248",
        },
        body: "{}",
      },
      env,
    );
    expect(issueRes.status).toBe(200);
    const { syncCode } = (await issueRes.json()) as { syncCode: string };
    expect(syncCode).toMatch(/^RTCH-/);

    const restoreBad = await app.request(
      "/api/sync/restore",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.248",
        },
        body: JSON.stringify({ syncCode: "RTCH-AAAA-BBBB-CCCC-DDDD" }),
      },
      env,
    );
    expect(restoreBad.status).toBe(404);

    const restoreOk = await app.request(
      "/api/sync/restore",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.248",
        },
        body: JSON.stringify({ syncCode }),
      },
      env,
    );
    expect(restoreOk.status).toBe(200);
    expect(restoreOk.headers.get("set-cookie")).toContain("rt_guest=");

    // Upstream failure refunds reserved AI quota credit.
    const refundIpHash = await hashRateLimitIdentifier("203.0.113.251");
    const refundBucket = `ai:${getUtcDateKey()}:ip:${refundIpHash}`;
    const fetchFailSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("error", { status: 503 }));
    const failedAiRes = await app.request(
      "/api/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.251",
        },
        body: JSON.stringify({
          question: "AIや仕組み化はどんな考え方で使っている？",
          history: [],
        }),
      },
      { ...env, GEMINI_API_KEY: "test-gemini-key" },
    );
    expect(failedAiRes.status).toBe(200);
    const refundedBody = (await failedAiRes.json()) as {
      aiUsage?: { used: number; limit: number; planTier: string };
    };
    expect(refundedBody.aiUsage).toEqual({
      used: 0,
      limit: 3,
      planTier: "free",
    });
    expect(await getDailyUsageCount(db, refundBucket)).toBe(0);
    fetchFailSpy.mockRestore();

    // Free daily AI quota uses IP bucket even when a free guest cookie is attached.
    const ipHash = await hashRateLimitIdentifier("203.0.113.249");
    const bucketKey = `ai:${getUtcDateKey()}:ip:${ipHash}`;
    for (let i = 0; i < 3; i += 1) {
      await consumeDailyUsage(db, bucketKey, 3, getUtcNextDayIso());
    }

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const quotaRes = await app.request(
      "/api/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `rt_guest=${encodeURIComponent(signedCookie)}`,
          "cf-connecting-ip": "203.0.113.249",
        },
        body: JSON.stringify({
          question: "AIや仕組み化はどんな考え方で使っている？",
          history: [],
        }),
      },
      { ...env, GEMINI_API_KEY: "test-gemini-key" },
    );
    expect(quotaRes.status).toBe(200);
    const quotaBody = (await quotaRes.json()) as {
      mode: string;
      quotaExceeded?: boolean;
      aiUsage?: { used: number; limit: number; planTier: string };
    };
    expect(quotaBody.mode).toBe("rule_based");
    expect(quotaBody.quotaExceeded).toBe(true);
    expect(quotaBody.aiUsage).toEqual({
      used: 3,
      limit: 3,
      planTier: "free",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("applies strict production CSP by default and omits CSP/HSTS only during Vite dev serve mode", () => {
    const prodHeaders = new Headers();
    applyDocumentSecurityHeaders(prodHeaders);
    expect(prodHeaders.get("Content-Security-Policy")).toContain(
      "script-src 'self'",
    );
    expect(prodHeaders.get("Strict-Transport-Security")).toBe(
      "max-age=31536000; includeSubDomains",
    );
    expect(prodHeaders.get("X-Content-Type-Options")).toBe("nosniff");

    const devHeaders = new Headers();
    applyDocumentSecurityHeaders(devHeaders, true);
    expect(devHeaders.get("Content-Security-Policy")).toBeNull();
    expect(devHeaders.get("Strict-Transport-Security")).toBeNull();
    expect(devHeaders.get("X-Content-Type-Options")).toBe("nosniff");
    expect(devHeaders.get("X-Frame-Options")).toBe("DENY");
    expect(devHeaders.get("Cache-Control")).toBe("no-cache");
  });
});
