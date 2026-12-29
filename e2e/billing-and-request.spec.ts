import { expect, test } from "@playwright/test";

test.describe("billing, legal, and direct request flows", () => {
  test("footer links reach all legal/pricing/request routes cleanly at 390px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const footerNav = page.getByRole("navigation", { name: "フッターリンク" });
    await expect(footerNav).toBeVisible();

    const routes = [
      { label: "料金プラン", path: "/pricing", text: "¥480" },
      {
        label: "本人に直接依頼",
        path: "/request",
        text: "たっちゃん本人に直接依頼する",
      },
      {
        label: "特定商取引法に基づく表記",
        path: "/tokutei",
        text: "請求があり次第、遅滞なく開示いたします",
      },
      { label: "利用規約", path: "/terms", text: "Stripe" },
      {
        label: "プライバシーポリシー",
        path: "/privacy",
        text: "Cloudflare Email Service",
      },
      { label: "お問い合わせ", path: "/contact", text: "contact@tatchan.app" },
    ] as const;

    for (const item of routes) {
      await footerNav.getByRole("link", { name: item.label }).click();
      await expect(page).toHaveURL(new RegExp(`${item.path}$`));
      await expect(page.locator("main")).toContainText(item.text);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
    }
  });

  test("deliverable pre-fills direct request and shows safety hotline for high distress", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await page.getByRole("button", { name: /人生相談のたっちゃん/ }).click();
    await page.getByRole("button", { name: "仕事・キャリア" }).click();
    await page
      .getByRole("button", { name: "かなり疲れていて、限界に近い" })
      .click();
    await page.getByRole("button", { name: /今の仕事を続けるか/ }).click();
    await page.getByRole("button", { name: "頭の中を整理したい" }).click();
    await page.getByRole("button", { name: "温かく整理してほしい" }).click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();

    await page
      .getByRole("button", {
        name: "人生相談たっちゃんの整理ノートの案内リンクを共有",
      })
      .click();
    const shareGroup = page.getByRole("group", { name: "共有メニュー" });
    await expect(shareGroup).toContainText(
      "相談内容は共有されず、シフトの案内リンクのみ共有されます",
    );
    const xHref = await shareGroup
      .getByRole("link", { name: "Xで共有" })
      .getAttribute("href");
    const lineHref = await shareGroup
      .getByRole("link", { name: "LINEで共有" })
      .getAttribute("href");
    expect(xHref).toContain("role%3Dlife-counselor");
    expect(xHref).not.toContain("0120");
    expect(lineHref).toContain("role%3Dlife-counselor");
    expect(lineHref).not.toContain("0120");
    const shareOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(shareOverflow.scrollWidth).toBeLessThanOrEqual(
      shareOverflow.clientWidth,
    );

    await page
      .getByRole("button", {
        name: /人生相談たっちゃんの整理ノートの内容で本人に直接依頼する/,
      })
      .click();
    await expect(page).toHaveURL(/\/request$/);
    await expect(
      page.getByLabel("AI画面から引き継いだ相談サマリー（編集・削除可）"),
    ).toBeVisible();

    await page
      .getByLabel(/相談・依頼内容/)
      .fill("もう消えたい気持ちがあり休職も考えています");
    await expect(
      page.getByRole("complementary", { name: "相談窓口と注意事項" }),
    ).toContainText("0120-279-338");
  });

  test("/pricing/success sets noindex and unconfigured billing/contact APIs fail safely", async ({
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
});
