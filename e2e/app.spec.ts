import { expect, test } from "@playwright/test";

test.describe("rental-tatchan E2E (automation 4-category focus)", () => {
  test("renders welcome screen with 4 sharp categories, metadata, and no runtime errors", async ({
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
      page.getByRole("heading", { name: "レンタルたっちゃん" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "設計図を作る" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "プロンプトを作る" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "ラクする手順を調べる" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "アイデアを整理する" }),
    ).toBeVisible();

    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://rental.tatchan.app/og-automation-engineer.png",
    );
    const scrollW = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollW).toBeLessThanOrEqual(390);
    expect(errors).toEqual([]);
  });

  test("completes 4-step category flow with share link and category switch at 390px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await page.getByRole("button", { name: "プロンプトを作る" }).click();
    await expect(page).toHaveURL(/\?category=prompt$/);
    await expect(page.getByText("質問 1 / 4")).toBeVisible();

    await page
      .getByRole("button", { name: "メモからお知らせ・議事録の下書き" })
      .click();
    await page
      .getByRole("button", { name: "紙・LINE・口頭連絡が中心" })
      .click();
    await page
      .getByRole("button", { name: "まずは無料枠だけで始めたい" })
      .click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();

    await expect(
      page.getByText("仕組み化メモ｜プロンプトを作る"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /本人に依頼|本人に相談/ }),
    ).toHaveCount(0);

    await page
      .getByRole("button", {
        name: "仕組み化メモ｜プロンプトを作るの案内リンクを共有",
      })
      .click();
    const xHref = await page
      .getByRole("link", { name: "Xで共有" })
      .getAttribute("href");
    expect(xHref).toContain("category%3Dprompt");

    const scrollW = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollW).toBeLessThanOrEqual(390);
  });

  test("supports sample preview and history drawer without shift API calls", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "サンプルを1つ見る" }).click();
    await expect(
      page.getByText("サンプル表示（AI作成回数は使いません）"),
    ).toBeVisible();

    await expect(page.getByRole("button", { name: /トリセツ/ })).toHaveCount(0);

    await page.getByRole("button", { name: /履歴/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("renders minimal footer links and /tip + /tip/success cleanly at 390px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const footerNav = page.getByRole("navigation", { name: "フッターリンク" });
    await expect(footerNav.getByRole("link")).toHaveCount(5);

    for (const item of [
      { label: "料金プラン", path: "/pricing", text: "¥480" },
      { label: "応援する", path: "/tip", text: "たっちゃんを少し応援する" },
      {
        label: "特定商取引法に基づく表記",
        path: "/tokutei",
        text: "contact@tatchan.app",
      },
      { label: "利用規約", path: "/terms", text: "Stripe" },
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

    await page.goto("/tip/success");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
  });

  test("rewrites OGP metadata dynamically for ?category= on the Worker edge", async ({
    page,
  }) => {
    const res = await page.request.get("/?category=blueprint");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-security-policy"]).toContain(
      "script-src 'self'",
    );
    const html = await res.text();
    expect(html).toContain("設計図を作る | 仕組み化担当のたっちゃん");
    expect(html).toContain("?category=blueprint");
    expect(html).toContain("og-automation-engineer.png");
  });
});
