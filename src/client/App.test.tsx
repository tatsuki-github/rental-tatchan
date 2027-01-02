import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("App — tatchan-bot", () => {
  it("renders clean single-screen welcome with starter questions and minimal footer", () => {
    render(<App onTrackEvent={vi.fn()} />);

    expect(
      screen.getByRole("heading", { name: "たっちゃんBot" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "たっちゃんに聞いてみる" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "AIや仕組み化はどんな考え方で使っている？",
      }),
    ).toBeInTheDocument();

    const footer = screen.getByRole("navigation", { name: "フッターリンク" });
    expect(footer).toHaveTextContent("本人に直接聞く");
    expect(footer).toHaveTextContent("料金プラン");
    expect(footer).toHaveTextContent("応援する");
    expect(footer).toHaveTextContent("特定商取引法に基づく表記");
    expect(footer).toHaveTextContent("利用規約");
    expect(footer).toHaveTextContent("プライバシーポリシー");
    expect(screen.getByRole("contentinfo")).toHaveTextContent("tatchan.app");
  });

  it("sends a starter question, renders grounded sources accordion, and supports follow-up", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url === "/api/chat") {
          return new Response(
            JSON.stringify({
              answer:
                "正直なところ、AIは人が本来のことに集中するための余白をつくる道具かなと思ってます。",
              confidence: "high",
              mode: "ai",
              sources: [
                {
                  id: "mem-core-002",
                  kind: "principle",
                  label: "考え方・判断軸",
                  content:
                    "AIや仕組み化は『人が本来のことに集中するための余白をつくる道具』として使う。",
                },
              ],
              followUpQuestions: ["小さく始めるコツは？"],
              generatedAt: "2027-01-02T00:00:00.000Z",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({}), { status: 200 });
      });

    render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "AIや仕組み化はどんな考え方で使っている？",
      }),
    );

    await waitFor(() => {
      expect(screen.getAllByText(/余白をつくる道具/).length).toBeGreaterThan(0);
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/chat", expect.anything());
    expect(screen.getByText("根拠 1件・AI回答")).toBeInTheDocument();
    expect(
      screen.getByText("根拠になったたっちゃんの情報（1件）"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "小さく始めるコツは？" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "会話をクリア" }));
    expect(
      screen.getByRole("heading", { name: "たっちゃんに聞いてみる" }),
    ).toBeInTheDocument();
  });

  it("ignores Enter while IME composing and submits on normal Enter", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        if (String(input) === "/api/chat") {
          return new Response(
            JSON.stringify({
              answer: "テスト回答です。",
              confidence: "none",
              mode: "rule_based",
              sources: [],
              followUpQuestions: [],
              generatedAt: "2027-01-02T00:00:00.000Z",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({}), { status: 200 });
      });

    render(<App onTrackEvent={vi.fn()} />);
    const input = screen.getByLabelText("たっちゃんへの質問");
    fireEvent.change(input, { target: { value: "テスト質問" } });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url) === "/api/chat"),
    ).toHaveLength(0);

    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText("公開情報なし")).toBeInTheDocument();
    });

    const escalateButton = screen.getByRole("button", {
      name: "この質問をたっちゃん本人に直接聞く（1回 ¥100）",
    });
    expect(escalateButton).toBeInTheDocument();
    fireEvent.click(escalateButton);
    expect(await screen.findByLabelText("聞きたいこと")).toHaveValue(
      "テスト質問",
    );
  });

  it("navigates cleanly to /pricing, /tip, and /tokutei", async () => {
    render(<App onTrackEvent={vi.fn()} />);

    fireEvent.click(
      screen
        .getByRole("navigation", { name: "フッターリンク" })
        .querySelector('a[href="/tokutei"]') as HTMLAnchorElement,
    );
    expect(await screen.findByText("contact@tatchan.app")).toBeInTheDocument();

    fireEvent.click(
      (
        await screen.findByRole("navigation", { name: "フッターリンク" })
      ).querySelector('a[href="/pricing"]') as HTMLAnchorElement,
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
