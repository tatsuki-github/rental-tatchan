import { expect, test } from "@playwright/test";

test.describe("billing & security checks", () => {
  test("/pricing/success sets noindex and unconfigured billing APIs fail safely", async ({
    page,
  }) => {
    await page.goto("/pricing/success");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );

    const subRes = await page.request.get("/api/stripe/subscription");
    expect(subRes.status()).toBe(200);
    const sub = (await subRes.json()) as {
      configured: boolean;
      planTier: string;
    };
    expect(sub.configured).toBe(false);
    expect(sub.planTier).toBe("free");

    const origin = new URL(page.url()).origin;
    const checkoutRes = await page.request.post("/api/stripe/checkout", {
      headers: { Origin: origin, "Content-Type": "application/json" },
      data: { returnPath: "/pricing" },
    });
    expect(checkoutRes.status()).toBe(503);

    const webhookRes = await page.request.post("/api/stripe/webhook", {
      data: "{}",
    });
    expect([400, 503]).toContain(webhookRes.status());

    const contactRes = await page.request.post("/api/contact", {
      headers: { Origin: origin, "Content-Type": "application/json" },
      data: {
        name: "テスト",
        replyEmail: "test@example.com",
        roleId: "running-coach",
        kind: "coaching",
        preferredFormat: "email_async",
        summary: "",
        message: "直接依頼APIの疎通確認テストメッセージです。",
        idempotencyKey: crypto.randomUUID(),
        website: "",
      },
    });
    expect([202, 503]).toContain(contactRes.status());
    if (contactRes.status() === 202) {
      expect(await contactRes.json()).toMatchObject({
        accepted: true,
        referenceId: expect.stringMatching(/^REQ-/),
      });
    }
  });

  test("/?role= rewrites OGP title and image metadata dynamically on the Worker edge with security headers", async ({
    page,
  }) => {
    const rootRes = await page.request.get("/");
    expect(rootRes.status()).toBe(200);
    expect(rootRes.headers()["content-security-policy"]).toContain(
      "script-src 'self'",
    );
    expect(rootRes.headers()["x-content-type-options"]).toBe("nosniff");
    expect(rootRes.headers()["cache-control"]).toBe("no-cache");

    const res = await page.request.get("/?role=running-coach");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-security-policy"]).toContain(
      "script-src 'self'",
    );
    expect(res.headers()["strict-transport-security"]).toContain("max-age=");
    expect(res.headers()["cache-control"]).toBe("no-cache");
    expect(res.headers().etag).toBeUndefined();
    const html = await res.text();
    expect(html).toContain("陸上コーチのたっちゃん | レンタルたっちゃん");
    expect(html).toContain("og-running-coach.png");
    expect(html).toContain("?role=running-coach");

    const ogImgRes = await page.request.get("/og-running-coach.png");
    expect(ogImgRes.status()).toBe(200);
    expect(ogImgRes.headers()["cross-origin-resource-policy"]).toBe(
      "cross-origin",
    );
  });
});
