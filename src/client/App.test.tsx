import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
  buildRuleBasedAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import { App } from "./App.tsx";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("App — 仕組み化担当のたっちゃん（4カテゴリ）", () => {
  it("renders exactly 4 deliverable-based categories and minimal footer with no inquiry forms", () => {
    render(<App onTrackEvent={vi.fn()} />);

    expect(
      screen.getByRole("button", { name: "設計図を作る" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "プロンプトを作る" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "ラクする手順を調べる" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "アイデアを整理する" }),
    ).toBeInTheDocument();

    // Old roles and removed direct/contact routes must not appear.
    expect(
      screen.queryByRole("button", { name: /陸上コーチのたっちゃん/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /家庭教師のたっちゃん/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /相談役のたっちゃん/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /直接依頼|直接相談|お問い合わせ/ }),
    ).not.toBeInTheDocument();

    const footer = screen.getByRole("navigation", { name: "フッターリンク" });
    expect(footer).toHaveTextContent("料金プラン");
    expect(footer).toHaveTextContent("応援する");
    expect(footer).toHaveTextContent("特定商取引法に基づく表記");
    expect(footer).toHaveTextContent("利用規約");
    expect(footer).toHaveTextContent("プライバシーポリシー");
  });

  it("completes the 4-question quick flow straight from a category card and shows category share URL", async () => {
    const onTrackEvent = vi.fn();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("/api/shifts/automation-engineer")) {
          return new Response(
            JSON.stringify({
              blueprint: buildRuleBasedAutomationBlueprint({
                ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
                domain: "content_docs",
                intent: "prompt",
                painPoint:
                  "箇条書きメモから読みやすいお知らせ・議事録を作るプロンプト",
              }),
              mode: "rule_based",
              generatedAt: "2026-12-31T00:00:00.000Z",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({}), { status: 200 });
      });

    render(<App onTrackEvent={onTrackEvent} />);
    fireEvent.click(screen.getByRole("button", { name: "プロンプトを作る" }));
    expect(screen.getByText("質問 1 / 4")).toBeInTheDocument();
    expect(window.location.search).toBe("?category=prompt");

    fireEvent.click(
      screen.getByRole("button", { name: "メモからお知らせ・議事録の下書き" }),
    );
    expect(screen.getByText("質問 2 / 4")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "紙・LINE・口頭連絡が中心" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "まずは無料枠だけで始めたい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("仕組み化メモ｜プロンプトを作る"),
      ).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/shifts/automation-engineer",
      expect.anything(),
    );

    // Action bar stays simple: no 本人に依頼 / 本人に相談 button.
    expect(
      screen.queryByRole("button", { name: /本人に依頼|本人に相談/ }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "仕組み化メモ｜プロンプトを作るの案内リンクを共有",
      }),
    );
    const xLink = screen.getByRole("link", { name: "Xで共有" });
    expect(xLink.getAttribute("href")).toContain("category%3Dprompt");

    // Cross-category suggestion lets users hop to another category cleanly.
    expect(screen.getByText("別のカテゴリも試す:")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "設計図を作る" }),
    ).toBeInTheDocument();
  });

  it("previews sample without API calls and supports opening HistoryDrawer", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
    const onTrackEvent = vi.fn();

    render(<App onTrackEvent={onTrackEvent} />);
    fireEvent.click(screen.getByRole("button", { name: "サンプルを1つ見る" }));
    expect(
      screen.getByText("サンプル表示（AI作成回数は使いません）"),
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).includes("/api/shifts/"),
      ),
    ).toHaveLength(0);
    expect(onTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ event: "sample_previewed" }),
    );

    expect(
      screen.queryByRole("button", { name: /トリセツ/ }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /履歴/ }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("boots directly into category from ?category= and ignores legacy ?role=running-coach", () => {
    window.history.replaceState(null, "", "/?category=idea");
    render(<App onTrackEvent={vi.fn()} />);
    expect(screen.getByText("質問 1 / 4")).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "作りたい案が多くて順番が決められない",
      }),
    ).toBeInTheDocument();
    cleanup();

    window.history.replaceState(null, "", "/?role=running-coach");
    render(<App onTrackEvent={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "設計図を作る" }),
    ).toBeInTheDocument();
  });

  it("shows minimal /tokutei contact email statically and keeps /pricing and /tip accessible", async () => {
    render(<App onTrackEvent={vi.fn()} />);

    fireEvent.click(
      screen
        .getByRole("navigation", { name: "フッターリンク" })
        .querySelector('a[href="/tokutei"]') as HTMLAnchorElement,
    );
    expect(await screen.findByText(/contact@tatchan.app/)).toBeInTheDocument();

    fireEvent.click(
      screen
        .getByRole("navigation", { name: "フッターリンク" })
        .querySelector('a[href="/pricing"]') as HTMLAnchorElement,
    );
    expect(await screen.findByText(/¥480/)).toBeInTheDocument();

    fireEvent.click(
      (
        await screen.findByRole("navigation", { name: "フッターリンク" })
      ).querySelector('a[href="/tip"]') as HTMLAnchorElement,
    );
    expect(
      await screen.findByRole("heading", { name: "たっちゃんを少し応援する" }),
    ).toBeInTheDocument();
  });
});
