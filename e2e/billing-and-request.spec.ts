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
      data: {},
    });
    expect(contactRes.status()).toBe(404);

    const shiftsRes = await page.request.get("/api/shifts");
    expect(shiftsRes.status()).toBe(404);
  });

  test("/ serves canonical tatchan-bot OGP metadata with strict security headers and no legacy role rewrite", async ({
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
    const html = await res.text();
    expect(html).toContain("たっちゃんBot");
    expect(html).toContain("og-tatchan-bot.png");
    expect(html).not.toContain("og-running-coach.png");

    const ogImgRes = await page.request.get("/og-tatchan-bot.png");
    expect(ogImgRes.status()).toBe(200);
    expect(ogImgRes.headers()["cross-origin-resource-policy"]).toBe(
      "cross-origin",
    );

    const robotsRes = await page.request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Disallow: /admin");
    expect(robotsText).toContain("Disallow: /direct");
    expect(robotsText).toContain("Sitemap: https://tatchan.app/sitemap.xml");

    const sitemapRes = await page.request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).toContain("<loc>https://tatchan.app/</loc>");
    expect(sitemapText).not.toContain("/admin");
    expect(sitemapText).not.toContain("/direct");
  });
});
