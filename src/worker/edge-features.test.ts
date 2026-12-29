import { afterEach, describe, expect, it, vi } from "vitest";
import { consumeDailyUsage } from "./billing-repository.ts";
import { createSqliteD1Adapter } from "./d1-test-helper.ts";
import app, { handleScheduled } from "./index.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Worker edge OGP & scheduled cleanup", () => {
  it("applies full document security headers on / and rewrites /?role= without ETag or If-None-Match", async () => {
    const capturedRequests: Request[] = [];
    const mockRewriter = {
      handlers: [] as Array<{
        selector: string;
        element: (el: {
          setInnerContent(v: string): void;
          setAttribute(k: string, v: string): void;
        }) => void;
      }>,
      on(
        selector: string,
        handler: {
          element: (el: {
            setInnerContent(v: string): void;
            setAttribute(k: string, v: string): void;
          }) => void;
        },
      ) {
        mockRewriter.handlers.push({ selector, ...handler });
        return mockRewriter;
      },
      transform(response: Response) {
        const applied: string[] = [];
        for (const h of mockRewriter.handlers) {
          h.element({
            setInnerContent: (v) => applied.push(`${h.selector}:${v}`),
            setAttribute: (k, v) => applied.push(`${h.selector}[${k}]=${v}`),
          });
        }
        return new Response(applied.join("\n"), {
          status: response.status,
          headers: response.headers,
        });
      },
    };
    vi.stubGlobal(
      "HTMLRewriter",
      class {
        on = mockRewriter.on;
        transform = mockRewriter.transform;
      },
    );

    const env = {
      ASSETS: {
        async fetch(req: Request) {
          capturedRequests.push(req);
          return new Response("<html><title>Default</title></html>", {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              ETag: '"static-etag"',
              "Last-Modified": "Mon, 29 Dec 2026 00:00:00 GMT",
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

    const roleRes = await app.request(
      "/?role=running-coach",
      {
        headers: {
          "If-None-Match": '"static-etag"',
          "If-Modified-Since": "Mon, 29 Dec 2026 00:00:00 GMT",
        },
      },
      env,
    );
    expect(roleRes.status).toBe(200);
    expect(capturedRequests[1]?.headers.get("if-none-match")).toBeNull();
    expect(capturedRequests[1]?.headers.get("if-modified-since")).toBeNull();
    expect(roleRes.headers.get("etag")).toBeNull();
    expect(roleRes.headers.get("last-modified")).toBeNull();
    expect(roleRes.headers.get("content-security-policy")).toContain(
      "script-src 'self'",
    );
    const body = await roleRes.text();
    expect(body).toContain("og-running-coach.png");
    expect(body).toContain("陸上コーチのたっちゃん");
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
