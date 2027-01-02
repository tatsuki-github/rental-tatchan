import { afterEach, describe, expect, it, vi } from "vitest";
import { consumeDailyUsage } from "./billing-repository.ts";
import { createSqliteD1Adapter } from "./d1-test-helper.ts";
import app, { handleScheduled } from "./index.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Worker edge OGP & scheduled cleanup", () => {
  it("applies full document security headers on / without legacy role OGP rewrite", async () => {
    const env = {
      ASSETS: {
        async fetch() {
          return new Response("<html><title>たっちゃんBot</title></html>", {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
            },
          });
        },
      },
    };

    const plainRes = await app.request("/", {}, env);
    expect(plainRes.status).toBe(200);
    expect(plainRes.headers.get("content-security-policy")).toContain(
      "script-src 'self'",
    );
    expect(plainRes.headers.get("cache-control")).toBe("no-cache");
    expect(plainRes.headers.get("cross-origin-opener-policy")).toBe(
      "same-origin",
    );

    const legacyRoleRes = await app.request("/?role=running-coach", {}, env);
    expect(legacyRoleRes.status).toBe(200);
    expect(legacyRoleRes.headers.get("content-security-policy")).toContain(
      "script-src 'self'",
    );
    const body = await legacyRoleRes.text();
    expect(body).not.toContain("og-running-coach.png");
    expect(body).toContain("たっちゃんBot");
  });

  it("handleScheduled cleans expired usage counters via D1", async () => {
    const db = createSqliteD1Adapter();
    await consumeDailyUsage(db, "ai:expired", 3, "2020-01-01T00:00:00.000Z");
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    await handleScheduled({}, { DB: db });
    expect(infoSpy).toHaveBeenCalledWith(
      expect.stringContaining('"usageCounters":1'),
    );
  });
});
