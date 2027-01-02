import { expect, test } from "@playwright/test";

test.describe("tatchan-bot E2E", () => {
  test("renders welcome screen cleanly at 390px with tatchan.app metadata and no runtime errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "たっちゃんBot" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "たっちゃんに聞いてみる" }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "暮らし・睡眠" }).click();
    await expect(
      page.getByRole("button", { name: "睡眠中央時刻はどう意識する？" }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "すべて" }).click();
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      "https://tatchan.app/",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://tatchan.app/og-tatchan-bot.png",
    );
    const scrollW = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollW).toBeLessThanOrEqual(390);
    expect(errors).toEqual([]);
  });

  test("answers starter question with grounded sources and answers unrelated question honestly", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await page
      .getByRole("button", {
        name: "AIや仕組み化はどんな考え方で使っている？",
      })
      .click();
    await expect(page.getByText(/根拠になったたっちゃんの情報/)).toBeVisible();
    await page.getByText(/根拠になったたっちゃんの情報/).click();
    await expect(page.getByText(/考え方・判断軸/).first()).toBeVisible();
    const firstSourceContentWidth = await page
      .locator("details ul li > span")
      .nth(1)
      .evaluate((el) => el.getBoundingClientRect().width);
    expect(firstSourceContentWidth).toBeGreaterThanOrEqual(200);

    await page.getByLabel("たっちゃんへの質問").fill("今日の火星の気温は？");
    await page.getByRole("button", { name: "送信" }).click();
    await expect(page.getByText("公開情報なし")).toBeVisible();

    const escalateBtn = page.getByRole("button", {
      name: "この質問をたっちゃん本人に直接聞く（1回 ¥100）",
    });
    await expect(escalateBtn).toBeVisible();
    await escalateBtn.click();
    await expect(page).toHaveURL(/\/direct$/);
    await expect(page.getByLabel("聞きたいこと")).toHaveValue(
      "今日の火星の気温は？",
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );

    const scrollW = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollW).toBeLessThanOrEqual(390);
  });

  test("renders /admin with noindex and no horizontal overflow at 390px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "本人に直接聞く（管理画面）" }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
    const scrollW = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollW).toBeLessThanOrEqual(390);
  });

  test("renders minimal footer routes (/direct, /pricing, /tip, /tokutei, /terms, /privacy) cleanly at 390px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const footerNav = page.getByRole("navigation", { name: "フッターリンク" });
    await expect(footerNav.getByRole("link")).toHaveCount(6);

    for (const item of [
      {
        label: "本人に直接聞く",
        path: "/direct",
        text: "たっちゃん本人に直接聞く（1回 ¥100）",
      },
      { label: "料金プラン", path: "/pricing", text: "¥480" },
      { label: "応援する", path: "/tip", text: "たっちゃんを少し応援する" },
      {
        label: "特定商取引法に基づく表記",
        path: "/tokutei",
        text: "contact@tatchan.app",
      },
      { label: "利用規約", path: "/terms", text: "たっちゃんBot" },
      {
        label: "プライバシーポリシー",
        path: "/privacy",
        text: "個人情報を極力持たない設計",
      },
    ]) {
      await footerNav.getByRole("link", { name: item.label }).click();
      await expect(page).toHaveURL(new RegExp(`${item.path}$`));
      await expect(page.locator("main")).toContainText(item.text);
      const scrollW = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(scrollW).toBeLessThanOrEqual(390);
    }
  });
});
