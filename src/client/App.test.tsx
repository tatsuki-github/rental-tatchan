import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type AutomationEngineerRequest,
  buildRuleBasedAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import {
  type RunningCoachRequest,
  buildRuleBasedRunningPlan,
} from "../shared/running-coach.ts";
import { SHIFT_ROLES, type ShiftRole } from "../shared/shifts.ts";
import {
  type WhylyTutorRequest,
  buildRuleBasedWhylyTutorPlan,
} from "../shared/whyly-tutor.ts";
import { App } from "./App.tsx";

const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard",
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (originalClipboardDescriptor) {
    Object.defineProperty(navigator, "clipboard", originalClipboardDescriptor);
  } else {
    Reflect.deleteProperty(navigator, "clipboard");
  }
});

function createRunningResponse(
  request: RunningCoachRequest,
  mode: "ai" | "rule_based" = "rule_based",
) {
  return new Response(
    JSON.stringify({
      plan: buildRuleBasedRunningPlan(request),
      mode,
      generatedAt: "2026-12-28T12:00:00.000Z",
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

function advanceRunningToNoteStep() {
  fireEvent.click(
    screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
  );
  fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
  fireEvent.click(screen.getByRole("button", { name: "10km" }));
  fireEvent.click(
    screen.getByRole("button", {
      name: "10km 42〜48分（キロ4分15秒〜4分50秒）",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "週4回" }));
  fireEvent.click(screen.getByRole("button", { name: "余裕あり" }));
}

describe("App (all three shifts in choice-driven chat UI)", () => {
  it("renders all three shift roles as available on initial greeting", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { name: "レンタルたっちゃん" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん.*出勤可能/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /家庭教師のたっちゃん.*出勤可能/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /仕組み化担当のたっちゃん.*出勤可能/,
      }),
    ).toBeInTheDocument();
  });

  it("still renders coming_soon message safely when a custom coming_soon role is passed", () => {
    const customRoles: readonly ShiftRole[] = SHIFT_ROLES.slice(0, 2).map(
      (role) =>
        role.id === "whyly-tutor" ? { ...role, status: "coming_soon" } : role,
    );
    render(<App roles={customRoles} />);

    fireEvent.click(
      screen.getByRole("button", { name: /家庭教師のたっちゃん.*準備中/ }),
    );
    expect(screen.getByRole("log")).toHaveTextContent(
      "現在準備中です。オープンしたら、こんな相談ができる予定だよ。",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "別のたっちゃんを選ぶ" }),
    );
    expect(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん.*出勤可能/ }),
    ).toBeInTheDocument();
  });

  it("runs whyly-tutor flow with quick replies, collapsible quiz, copy, and simpler adjustment", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url, init) => {
        expect(url).toBe("/api/shifts/whyly-tutor");
        const body = JSON.parse(String(init?.body)) as WhylyTutorRequest;
        return new Response(
          JSON.stringify({
            plan: buildRuleBasedWhylyTutorPlan(body),
            mode: "rule_based",
            generatedAt: "2026-12-28T12:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      });

    render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: /家庭教師のたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "中学生" }));
    fireEvent.click(screen.getByRole("button", { name: "理科" }));
    fireEvent.click(screen.getByRole("button", { name: "オームの法則・回路" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "公式やルールの意味がしっくりこない",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "1ステップずつ順番に" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("家庭教師たっちゃんのステップ解説シート"),
      ).toBeInTheDocument();
    });

    const hintSummary = screen.getByText("ヒントを見る");
    const answerSummary = screen.getByText("答えと解説を見る");
    expect(hintSummary.closest("details")).not.toHaveAttribute("open");
    fireEvent.click(hintSummary);
    fireEvent.click(answerSummary);
    expect(hintSummary.closest("details")).toHaveAttribute("open");
    expect(answerSummary.closest("details")).toHaveAttribute("open");

    fireEvent.click(screen.getByRole("button", { name: "解説をコピー" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "コピーしました" }),
      ).toBeInTheDocument();
    });
    expect(writeText.mock.calls[0]?.[0]).toContain(
      "【レンタルたっちゃん｜家庭教師ステップ解説】",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "もっとやさしく言い換える" }),
    );
    await waitFor(() => {
      expect(
        screen.getAllByText("家庭教師たっちゃんのステップ解説シート"),
      ).toHaveLength(2);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const secondPayload = JSON.parse(
      String(fetchSpy.mock.calls[1]?.[1]?.body),
    ) as WhylyTutorRequest;
    expect(secondPayload.explanationStyle).toBe("gentle_analogy");
  });

  it("runs automation-engineer flow with custom pain input, copy, and simplify adjustment", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url, init) => {
        expect(url).toBe("/api/shifts/automation-engineer");
        const body = JSON.parse(
          String(init?.body),
        ) as AutomationEngineerRequest;
        return new Response(
          JSON.stringify({
            blueprint: buildRuleBasedAutomationBlueprint(body),
            mode: "ai",
            generatedAt: "2026-12-28T12:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      });

    render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: /仕組み化担当のたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "開発・AI・MCP連携" }));
    fireEvent.click(screen.getByRole("button", { name: "1人で運用" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "スクリプトやWebアプリを一部運用中",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    fireEvent.change(screen.getByLabelText("一番の困りごと"), {
      target: { value: "MCP連携の設定作業を減らしたい" },
    });
    fireEvent.click(screen.getByRole("button", { name: "送信する" }));

    fireEvent.click(
      screen.getByRole("button", { name: "自分でコードを書いて運用できる" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "まずは無料枠だけで始めたい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("仕組み化担当たっちゃんの最小構成設計メモ"),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("AI生成（たっちゃん監修）")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "設計メモをコピー" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "コピーしました" }),
      ).toBeInTheDocument();
    });
    expect(writeText.mock.calls[0]?.[0]).toContain(
      "【レンタルたっちゃん｜仕組み化設計メモ】",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "もっとシンプルにする" }),
    );
    await waitFor(() => {
      expect(
        screen.getAllByText("仕組み化担当たっちゃんの最小構成設計メモ"),
      ).toHaveLength(2);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const secondPayload = JSON.parse(
      String(fetchSpy.mock.calls[1]?.[1]?.body),
    ) as AutomationEngineerRequest;
    expect(secondPayload.techComfort).toBe("ai_assisted");
  });

  it("keeps running-coach flow working with quick replies, lighter regeneration, and copy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
        return createRunningResponse(body);
      });

    render(<App />);
    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "メニューをコピー" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "コピーしました" }),
      ).toBeInTheDocument();
    });
    expect(writeText.mock.calls[0]?.[0]).toContain(
      "【レンタルたっちゃん｜陸上コーチ週間メニュー】",
    );

    fireEvent.click(screen.getByRole("button", { name: "もう少し軽めにする" }));
    await waitFor(() => {
      expect(
        screen.getAllByText("たっちゃんからの週間メニュー納品書"),
      ).toHaveLength(2);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("validates custom input, restores focus on cancel, and supports going back one step", () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    fireEvent.click(screen.getByRole("button", { name: "← 1つ戻る" }));
    expect(screen.getByText("質問 1 / 6")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    fireEvent.click(screen.getByRole("button", { name: "10km" }));
    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    fireEvent.click(screen.getByRole("button", { name: "送信する" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "現在の走力（タイムや普段のペース）を入力するか",
    );

    fireEvent.click(screen.getByRole("button", { name: "選択肢に戻る" }));
    expect(
      screen.getByRole("button", { name: "自分で入力する" }),
    ).toHaveFocus();
  });

  it("handles malformed error/200 JSON, clipboard failure, and abort on reset safely", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: vi.fn().mockRejectedValue(new Error("denied")),
      },
      configurable: true,
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { message: { bad: true }, details: [{ x: 1 }, " "] },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ mode: "ai", plan: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockImplementationOnce(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
        return createRunningResponse(body);
      });

    render(<App />);
    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "作成に失敗しました。少し時間をおいてお試しください。",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "もう一度試す" }));
    await waitFor(() => {
      expect(screen.getByRole("log")).toHaveTextContent(
        "データの受け取りに失敗しました。",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "もう一度試す" }));
    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "メニューをコピー" }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "クリップボードへのコピーに失敗しました。",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "最初から" }));
    expect(
      screen.getByRole("button", { name: /家庭教師のたっちゃん/ }),
    ).toBeInTheDocument();
  });

  it("aborts in-flight requests on reset and ignores late error rejection", async () => {
    let capturedSignal: AbortSignal | undefined;
    let rejectJson: ((reason?: unknown) => void) | undefined;

    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return {
        ok: false,
        json: () =>
          new Promise((_resolve, reject) => {
            rejectJson = reject;
          }),
      } as unknown as Response;
    });

    render(<App />);
    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    expect(
      screen.getByText("たっちゃんが週間メニューを組み立てています..."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "最初から" }));
    expect(capturedSignal?.aborted).toBe(true);

    rejectJson?.(new Error("late failure"));
    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  it("renders empty state safely when no roles exist", () => {
    render(<App roles={[]} />);

    expect(
      screen.getByText("現在選べるシフトがありません。"),
    ).toBeInTheDocument();
  });
});
