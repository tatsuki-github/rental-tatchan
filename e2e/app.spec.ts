import { readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";

async function assertViewportContained(page: Page) {
  const metrics = await page.evaluate(() => {
    const dock = document.querySelector('section[aria-label="回答の選択肢"]');
    const header = document.querySelector("header");
    const appShell = document.querySelector("#root > div");
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      scrollY: window.scrollY,
      appScrollHeight: appShell?.scrollHeight ?? 0,
      headerTop: header ? Math.round(header.getBoundingClientRect().top) : -1,
      dockBottom: dock ? Math.round(dock.getBoundingClientRect().bottom) : -1,
    };
  });

  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollHeight).toBe(metrics.innerHeight);
  expect(metrics.scrollY).toBe(0);
  expect(metrics.appScrollHeight).toBe(metrics.innerHeight);
  expect(metrics.headerTop).toBe(0);
  expect(
    Math.abs(metrics.dockBottom - metrics.innerHeight),
  ).toBeLessThanOrEqual(1);
}

test.describe("rental-tatchan E2E", () => {
  test("renders welcome screen with 4 shifts, metadata, and no runtime errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "レンタルたっちゃん" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /家庭教師のたっちゃん/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /仕組み化担当のたっちゃん/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /相談役のたっちゃん/ }),
    ).toBeVisible();

    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://rental.tatchan.app/og-image.png",
    );
    await expect(
      page.locator('link[rel="icon"][type="image/svg+xml"]'),
    ).toHaveAttribute("href", "/favicon.svg");
    await expect(
      page.locator('link[rel="icon"][type="image/png"]'),
    ).toHaveAttribute("href", "/favicon.png");

    await assertViewportContained(page);
    expect(errors).toEqual([]);
  });

  test("prevents double scrollbars and blank bottom area after whyly-tutor delivery, details, feedback, and adjustment", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /家庭教師のたっちゃん/ }).click();
    await page.getByRole("button", { name: "数学" }).click();
    await page.getByRole("button", { name: "一次関数のグラフと傾き" }).click();
    await page
      .getByRole("button", { name: "公式やルールの意味がしっくりこない" })
      .click();
    await page.getByRole("button", { name: "1ステップずつ順番に" }).click();
    await page.getByRole("button", { name: "ふだんの予習・復習" }).click();
    await page.getByRole("button", { name: "授業は聞いたけど曖昧" }).click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();

    await expect(
      page.getByText("家庭教師たっちゃんのステップ解説シート"),
    ).toBeVisible();
    await assertViewportContained(page);

    await page.getByText("ヒントを見る", { exact: true }).click();
    await page.getByText("答えと解説を見る", { exact: true }).click();
    await page.getByRole("button", { name: "もう少し", exact: true }).click();
    await assertViewportContained(page);

    await page
      .getByRole("button", { name: "もっとやさしく言い換える" })
      .click();
    await expect(
      page.getByText("家庭教師たっちゃんのステップ解説シート"),
    ).toHaveCount(2);
    await assertViewportContained(page);

    await page.getByRole("log").evaluate((el) => {
      el.scrollTop = 0;
    });
    await expect(page.getByRole("button", { name: "最新へ" })).toBeVisible();

    await page.getByRole("button", { name: "別のたっちゃんを選ぶ" }).click();
    await assertViewportContained(page);

    await page.getByRole("button", { name: "最初から" }).click();
    await assertViewportContained(page);
  });

  test("shows safety hotlines and hides encouraging_push for high-distress life-counselor flow", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /相談役のたっちゃん/ }).click();
    await page.getByRole("button", { name: "疲れ・燃え尽き" }).click();
    await page
      .getByRole("button", { name: "かなり疲れていて、限界に近い" })
      .click();
    await page
      .getByRole("button", {
        name: "睡眠や食欲など生活の土台が崩れ始めている",
      })
      .click();
    await page
      .getByRole("button", {
        name: "気力が湧かず、好きだったことにも手が伸びない",
      })
      .click();
    await page.getByRole("button", { name: "まずは話を聞いてほしい" }).click();

    await expect(
      page.getByRole("button", { name: "少し背中を押してほしい" }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: "温かく整理してほしい" }).click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();

    await expect(
      page.getByRole("link", { name: "0120-279-338" }),
    ).toHaveAttribute("href", "tel:0120279338");
    await expect(
      page.getByRole("link", { name: "0570-064-556" }),
    ).toHaveAttribute("href", "tel:0570064556");
    await page.getByRole("button", { name: "役に立った" }).click();
    await expect(
      page.getByRole("button", { name: "よければ1杯分で応援する" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /本人に直接相談する/ }),
    ).toHaveCount(0);
    await assertViewportContained(page);
  });

  test("keeps mobile and short landscape layouts contained across running-coach delivery", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: /陸上コーチのたっちゃん/ }).click();
    await page.getByRole("button", { name: "市民ランナー" }).click();
    await page.getByRole("button", { name: "10km" }).click();
    await page
      .getByRole("button", { name: "10km 42〜48分（キロ4分15秒〜4分50秒）" })
      .click();
    await page.getByRole("button", { name: "まだない・分からない" }).click();
    await page.getByRole("button", { name: "40〜60km" }).click();
    await page
      .getByRole("button", { name: "1〜3か月先（積み上げ期）" })
      .click();
    await page.getByRole("button", { name: "週4回" }).click();
    await page
      .getByRole("button", { name: "週末（土・日）にロング・メインを置く" })
      .click();
    await page
      .getByRole("button", { name: "週2回（速め＋遅め/ロング）" })
      .click();
    await page
      .getByRole("button", {
        name: "時期・距離でおまかせ（ピーキングファネル）",
      })
      .click();
    await page.getByRole("button", { name: "余裕あり" }).click();
    await page.getByRole("button", { name: "特になし" }).click();
    await page.getByRole("button", { name: "ロード中心" }).click();
    await page.getByRole("button", { name: "続けるリズムを作りたい" }).click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();

    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toBeVisible();
    await assertViewportContained(page);

    await page.setViewportSize({ width: 667, height: 375 });
    await assertViewportContained(page);
  });

  test("persists opt-in local history across reload and applies print media layout cleanly", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /履歴/ }).click();
    const toggle = page.getByRole("switch", {
      name: "新しい回答を端末に保存",
    });
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await toggle.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("button", { name: /履歴/ })).toBeFocused();

    await page.getByRole("button", { name: /陸上コーチのたっちゃん/ }).click();
    await page.getByRole("button", { name: "市民ランナー" }).click();
    await page.getByRole("button", { name: "10km" }).click();
    await page
      .getByRole("button", { name: "10km 42〜48分（キロ4分15秒〜4分50秒）" })
      .click();
    await page.getByRole("button", { name: "まだない・分からない" }).click();
    await page.getByRole("button", { name: "40〜60km" }).click();
    await page
      .getByRole("button", { name: "1〜3か月先（積み上げ期）" })
      .click();
    await page.getByRole("button", { name: "週4回" }).click();
    await page
      .getByRole("button", { name: "週末（土・日）にロング・メインを置く" })
      .click();
    await page
      .getByRole("button", { name: "週2回（速め＋遅め/ロング）" })
      .click();
    await page
      .getByRole("button", {
        name: "時期・距離でおまかせ（ピーキングファネル）",
      })
      .click();
    await page.getByRole("button", { name: "余裕あり" }).click();
    await page.getByRole("button", { name: "特になし" }).click();
    await page.getByRole("button", { name: "ロード中心" }).click();
    await page.getByRole("button", { name: "続けるリズムを作りたい" }).click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();
    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: /履歴/ }).click();
    await page.getByRole("button", { name: /をひらいて見返す$/ }).click();
    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "もう少し軽めにする" }),
    ).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await assertViewportContained(page);

    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header")).toBeHidden();
    await expect(
      page.locator('section[aria-label="回答の選択肢"]'),
    ).toBeHidden();
    await expect(
      page.getByRole("group", { name: "回答のフィードバック" }),
    ).toBeHidden();
    await expect(
      page.getByText("保存していた履歴から、前回の回答をひらきました。"),
    ).toBeHidden();
    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toBeVisible();
    const dayBadgeColors = await page
      .locator("article.deliverable-print-card ol span.rounded-full")
      .first()
      .evaluate((el) => {
        const style = window.getComputedStyle(el);
        return { color: style.color, backgroundColor: style.backgroundColor };
      });
    expect(dayBadgeColors.backgroundColor).toBe("rgb(255, 255, 255)");
    expect(dayBadgeColors.color).toMatch(
      /^(rgb\(15, 23, 42\)|oklch\(0\.208 0\.042 265\.755\))$/,
    );
  });

  test("supports ?role= deep links, PWA manifest/icons, and .ics calendar export", async ({
    page,
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    expect(manifestRes.headers()["content-type"]).toContain(
      "application/manifest+json",
    );
    const manifest = (await manifestRes.json()) as {
      display: string;
      shortcuts: { url: string }[];
      icons: { src: string }[];
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.shortcuts).toHaveLength(4);
    for (const icon of manifest.icons) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.status()).toBe(200);
    }

    await page.goto("/?role=running-coach");
    await expect(page.getByText("質問 1 / 15")).toBeVisible();
    await assertViewportContained(page);

    await page.getByRole("button", { name: "市民ランナー" }).click();
    await page.getByRole("button", { name: "10km" }).click();
    await page
      .getByRole("button", { name: "10km 42〜48分（キロ4分15秒〜4分50秒）" })
      .click();
    await page.getByRole("button", { name: "まだない・分からない" }).click();
    await page.getByRole("button", { name: "40〜60km" }).click();
    await page
      .getByRole("button", { name: "1〜3か月先（積み上げ期）" })
      .click();
    await page.getByRole("button", { name: "週4回" }).click();
    await page
      .getByRole("button", { name: "週末（土・日）にロング・メインを置く" })
      .click();
    await page
      .getByRole("button", { name: "週2回（速め＋遅め/ロング）" })
      .click();
    await page
      .getByRole("button", {
        name: "時期・距離でおまかせ（ピーキングファネル）",
      })
      .click();
    await page.getByRole("button", { name: "余裕あり" }).click();
    await page.getByRole("button", { name: "特になし" }).click();
    await page.getByRole("button", { name: "ロード中心" }).click();
    await page.getByRole("button", { name: "続けるリズムを作りたい" }).click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();
    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page
      .getByRole("button", {
        name: "たっちゃんからの週間メニュー納品書をカレンダーに追加",
      })
      .click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /^rental-tatchan-running-\d{8}\.ics$/,
    );
    const downloadPath = await download.path();
    expect(downloadPath).not.toBeNull();
    if (downloadPath) {
      const icsContent = readFileSync(downloadPath, "utf8");
      expect(icsContent).toContain("BEGIN:VCALENDAR\r\n");
      expect(icsContent.match(/BEGIN:VEVENT\r\n/g)).toHaveLength(7);
      expect(icsContent).toContain("END:VCALENDAR\r\n");
    }

    // Verify all 3 deliverable action buttons wrap cleanly inside the card on 390px mobile.
    await page.setViewportSize({ width: 390, height: 844 });
    await assertViewportContained(page);
    const overflowCount = await page
      .locator("article.deliverable-print-card")
      .first()
      .evaluate((article) => {
        const cardRight = article.getBoundingClientRect().right;
        const buttons = Array.from(article.querySelectorAll("button"));
        return buttons.filter(
          (btn) => btn.getBoundingClientRect().right > cardRight + 1,
        ).length;
      });
    expect(overflowCount).toBe(0);

    await page.getByRole("button", { name: "最初から" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("shows grounded appliedPrinciples chips and Tatchan guide modal with 390px header containment", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await page
      .getByRole("button", {
        name: /たっちゃんのトリセツを見る/,
      })
      .click();
    const guideDialog = page.getByRole("dialog", {
      name: "たっちゃんのトリセツ",
    });
    await expect(guideDialog).toBeVisible();
    await expect(guideDialog).toContainText("mem-v13");
    await page.keyboard.press("Escape");
    await expect(guideDialog).toBeHidden();
    await expect(
      page.getByRole("button", {
        name: /たっちゃんのトリセツを見る/,
      }),
    ).toBeFocused();

    await page.getByRole("button", { name: /陸上コーチのたっちゃん/ }).click();
    await page.getByRole("button", { name: "市民ランナー" }).click();
    await page.getByRole("button", { name: "10km" }).click();
    await page
      .getByRole("button", { name: "10km 42〜48分（キロ4分15秒〜4分50秒）" })
      .click();
    await page.getByRole("button", { name: "まだない・分からない" }).click();
    await page.getByRole("button", { name: "40〜60km" }).click();
    await page
      .getByRole("button", { name: "1〜3か月先（積み上げ期）" })
      .click();
    await page.getByRole("button", { name: "週4回" }).click();
    await page
      .getByRole("button", { name: "週末（土・日）にロング・メインを置く" })
      .click();
    await page
      .getByRole("button", { name: "週2回（速め＋遅め/ロング）" })
      .click();
    await page
      .getByRole("button", {
        name: "時期・距離でおまかせ（ピーキングファネル）",
      })
      .click();
    await page.getByRole("button", { name: "余裕あり" }).click();
    await page.getByRole("button", { name: "特になし" }).click();
    await page.getByRole("button", { name: "ロード中心" }).click();
    await page.getByRole("button", { name: "続けるリズムを作りたい" }).click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();

    await expect(
      page.getByText("今回ベースにしたたっちゃんの考え方"),
    ).toBeVisible();
    await assertViewportContained(page);

    // Confirm all 3 header buttons fit cleanly inside the 390px viewport.
    const headerOverflow = await page.locator("header").evaluate((header) => {
      const headerRight = header.getBoundingClientRect().right;
      const buttons = Array.from(header.querySelectorAll("button"));
      return buttons.filter(
        (btn) => btn.getBoundingClientRect().right > headerRight + 1,
      ).length;
    });
    expect(headerOverflow).toBe(0);
  });

  test("supports sample preview and direct summary chip jump-back at 390px mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByText(/無料・約1分/).first()).toBeVisible();
    await page.getByRole("button", { name: /サンプルを1つ見る/ }).click();
    await expect(
      page.getByText("サンプル表示（AI作成回数は使いません）"),
    ).toBeVisible();
    await assertViewportContained(page);

    // Switch across the other 3 roles' samples cleanly (replaces prior sample).
    await page
      .getByRole("button", { name: "家庭教師のサンプルを見る" })
      .click();
    await expect(
      page.getByText("家庭教師たっちゃんのステップ解説シート"),
    ).toBeVisible();
    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toHaveCount(0);
    await assertViewportContained(page);
    await page
      .getByRole("button", { name: "陸上コーチのサンプルを見る" })
      .click();
    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toHaveCount(1);
    await expect(
      page.getByText("家庭教師たっちゃんのステップ解説シート"),
    ).toHaveCount(0);

    await page
      .getByRole("button", { name: "この役割で自分用に相談する" })
      .click();
    await page.getByRole("button", { name: "市民ランナー" }).click();
    await page.getByRole("button", { name: "10km" }).click();
    await page
      .getByRole("button", { name: "10km 42〜48分（キロ4分15秒〜4分50秒）" })
      .click();
    await expect(page.getByText("質問 4 / 15")).toBeVisible();

    await page
      .getByRole("button", { name: "10km（タップして選び直す）" })
      .click();
    await expect(page.getByText("質問 2 / 15")).toBeVisible();
    await assertViewportContained(page);
  });

  test("completes quick-mode 6-step running-coach flow with priorityRule and 1-tap redo by feedback reason", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: /陸上コーチのたっちゃん/ }).click();
    await expect(page.getByText("質問 1 / 15")).toBeVisible();
    await expect(
      page.getByText(/手早く試したいときは「さくっと版（6問）」/),
    ).toBeVisible();

    await page.getByRole("button", { name: "さくっと版（6問）" }).click();
    await expect(page.getByText("質問 1 / 6")).toBeVisible();
    await page.getByRole("button", { name: "市民ランナー" }).click();
    await page.getByRole("button", { name: "10km" }).click();
    await page
      .getByRole("button", { name: "10km 42〜48分（キロ4分15秒〜4分50秒）" })
      .click();
    await page.getByRole("button", { name: "週4回" }).click();
    await page.getByRole("button", { name: "余裕あり" }).click();
    await page.getByRole("button", { name: "特になし（おまかせ）" }).click();

    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toBeVisible();
    await expect(page.getByText(/【優先順位】/)).toBeVisible();
    await assertViewportContained(page);

    await page.getByRole("button", { name: "もう少し", exact: true }).click();
    await page.getByRole("button", { name: "少しむずかしい" }).click();
    await page
      .getByRole("button", { name: "この理由を反映して作り直す" })
      .click();
    await expect(
      page.getByText("たっちゃんからの週間メニュー納品書"),
    ).toBeVisible();
    await assertViewportContained(page);
  });

  test("renders /tip and /tip/success cleanly at 390px with noindex", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tip");
    await expect(
      page.getByRole("heading", { name: "たっちゃんを少し応援する" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /¥300/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /¥1,000/ })).toBeVisible();
    const scrollW = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollW).toBeLessThanOrEqual(390);

    await page.goto("/tip/success");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
  });

  test("renders /direct and /admin cleanly at 390px with noindex and 3-step selection", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/direct");
    await expect(
      page.getByRole("heading", { name: "たっちゃん本人に直接相談する" }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
    await page.getByRole("button", { name: /仕組み化・効率化/ }).click();
    await page.getByRole("button", { name: /手順で整理/ }).click();
    const scrollW = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollW).toBeLessThanOrEqual(390);

    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "直接相談 管理画面（オーナー専用）" }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
  });
});
