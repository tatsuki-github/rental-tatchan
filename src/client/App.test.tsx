import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type AutomationEngineerRequest,
  buildRuleBasedAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import {
  type LifeCounselorRequest,
  buildRuleBasedLifeCounselorNote,
} from "../shared/life-counselor.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  type RunningCoachRequest,
  buildRuleBasedRunningPlan,
} from "../shared/running-coach.ts";
import { SHIFT_ROLES, type ShiftRole } from "../shared/shifts.ts";
import type { ClientTelemetryEvent } from "../shared/telemetry.ts";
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
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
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
  fireEvent.click(screen.getByRole("button", { name: "まだない・分からない" }));
  fireEvent.click(screen.getByRole("button", { name: "40〜60km" }));
  fireEvent.click(
    screen.getByRole("button", { name: "1〜3か月先（積み上げ期）" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "週4回" }));
  fireEvent.click(
    screen.getByRole("button", {
      name: "週末（土・日）にロング・メインを置く",
    }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "週2回（速め＋遅め/ロング）" }),
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: "時期・距離でおまかせ（ピーキングファネル）",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "余裕あり" }));
  fireEvent.click(screen.getByRole("button", { name: "特になし" }));
  fireEvent.click(screen.getByRole("button", { name: "ロード中心" }));
  fireEvent.click(
    screen.getByRole("button", { name: "続けるリズムを作りたい" }),
  );
}

describe("App (all four shifts in choice-driven chat UI)", () => {
  it("renders all four shift roles as available on initial greeting", () => {
    render(<App onTrackEvent={vi.fn()} />);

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
    expect(
      screen.getByRole("button", { name: /相談役のたっちゃん.*出勤可能/ }),
    ).toBeInTheDocument();
  });

  it("runs life-counselor flow with copy, gentler then tiny_step adjustments, and safety notice", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url, init) => {
        expect(url).toBe("/api/shifts/life-counselor");
        const body = JSON.parse(String(init?.body)) as LifeCounselorRequest;
        return new Response(
          JSON.stringify({
            note: buildRuleBasedLifeCounselorNote(body),
            mode: "rule_based",
            generatedAt: "2026-12-28T12:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      });

    render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /相談役のたっちゃん/ }));
    fireEvent.click(screen.getByRole("button", { name: "仕事・キャリア" }));
    fireEvent.click(
      screen.getByRole("button", { name: "迷っていて決断できない" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "眠れていて生活リズムは大丈夫" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    fireEvent.change(screen.getByLabelText("いま一番ひっかかっていること"), {
      target: { value: "今の働き方を見直したい" },
    });
    fireEvent.click(screen.getByRole("button", { name: "送信する" }));
    fireEvent.click(screen.getByRole("button", { name: "頭の中を整理したい" }));
    fireEvent.click(
      screen.getByRole("button", { name: "温かく整理してほしい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("相談役たっちゃんの整理ノート"),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("log")).toHaveTextContent("専門助言ではありません");

    fireEvent.click(screen.getByRole("button", { name: "整理メモをコピー" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "コピーしました" }),
      ).toBeInTheDocument();
    });
    expect(writeText.mock.calls[0]?.[0]).toContain(
      "【レンタルたっちゃん｜相談役の整理ノート】",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "もっと優しく受け止める" }),
    );
    await waitFor(() => {
      expect(screen.getAllByText("相談役たっちゃんの整理ノート")).toHaveLength(
        2,
      );
    });

    fireEvent.click(
      screen.getByRole("button", { name: "もっと小さな一歩にする" }),
    );
    await waitFor(() => {
      expect(screen.getAllByText("相談役たっちゃんの整理ノート")).toHaveLength(
        3,
      );
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(
      (
        JSON.parse(
          String(fetchSpy.mock.calls[1]?.[1]?.body),
        ) as LifeCounselorRequest
      ).tone,
    ).toBe("gentle_empathy");
    expect(
      (
        JSON.parse(
          String(fetchSpy.mock.calls[2]?.[1]?.body),
        ) as LifeCounselorRequest
      ).goal,
    ).toBe("tiny_step");
  });

  it("hides encouraging_push and displays hotline numbers for exhausted life-counselor requests", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as LifeCounselorRequest;
      return new Response(
        JSON.stringify({
          note: buildRuleBasedLifeCounselorNote(body),
          mode: "rule_based",
          generatedAt: "2026-12-28T12:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /相談役のたっちゃん/ }));
    fireEvent.click(screen.getByRole("button", { name: "疲れ・燃え尽き" }));
    fireEvent.click(
      screen.getByRole("button", { name: "かなり疲れていて、限界に近い" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "睡眠や食欲など生活の土台が崩れ始めている",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "気力が湧かず、好きだったことにも手が伸びない",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "まずは話を聞いてほしい" }),
    );

    expect(
      screen.queryByRole("button", { name: "少し背中を押してほしい" }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "温かく整理してほしい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "0120-279-338" }),
      ).toHaveAttribute("href", "tel:0120279338");
      expect(
        screen.getByRole("link", { name: "0570-064-556" }),
      ).toHaveAttribute("href", "tel:0570064556");
    });
  });

  it("still renders coming_soon message safely when a custom coming_soon role is passed", () => {
    const customRoles: readonly ShiftRole[] = SHIFT_ROLES.slice(0, 2).map(
      (role) =>
        role.id === "whyly-tutor" ? { ...role, status: "coming_soon" } : role,
    );
    render(<App roles={customRoles} onTrackEvent={vi.fn()} />);

    fireEvent.click(
      screen.getByRole("button", { name: /家庭教師のたっちゃん.*準備中/ }),
    );
    expect(screen.getByRole("log")).toHaveTextContent(
      "現在準備中です。オープンしたら、こんな相談ができる予定です。",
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

    render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /家庭教師のたっちゃん/ }),
    );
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
    fireEvent.click(screen.getByRole("button", { name: "ふだんの予習・復習" }));
    fireEvent.click(
      screen.getByRole("button", { name: "授業は聞いたけど曖昧" }),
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

    render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /仕組み化担当のたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "開発・AIツール連携" }));
    fireEvent.click(screen.getByRole("button", { name: "1人で運用" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "プログラムや自作ツールを一部使っている",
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
      screen.getByRole("button", { name: "週に数回（30分〜2時間）" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "チーム内・自分だけのメモ" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("仕組み化担当たっちゃんのシンプル設計メモ"),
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
        screen.getAllByText("仕組み化担当たっちゃんのシンプル設計メモ"),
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

    render(<App onTrackEvent={vi.fn()} />);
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
    render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    fireEvent.click(screen.getByRole("button", { name: "1つ戻る" }));
    expect(screen.getByText("質問 1 / 15")).toBeInTheDocument();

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

    render(<App onTrackEvent={vi.fn()} />);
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
        "回答をうまく受け取れませんでした。",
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
        "コピーできませんでした。",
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

    render(<App onTrackEvent={vi.fn()} />);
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
    render(<App roles={[]} onTrackEvent={vi.fn()} />);

    expect(
      screen.getByText("現在選べるシフトがありません。"),
    ).toBeInTheDocument();
  });

  it("emits PII-free telemetry with X-Session-Id correlation and handles 1-tap feedback", async () => {
    const tracked: ClientTelemetryEvent[] = [];
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
        return createRunningResponse(body, "ai");
      });

    render(<App onTrackEvent={(event) => tracked.push(event)} />);
    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("この回答は役立ちましたか？"),
      ).toBeInTheDocument();
    });

    const headers = fetchSpy.mock.calls[0]?.[1]?.headers as
      | Record<string, string>
      | undefined;
    const headerSessionId = headers?.["X-Session-Id"];
    expect(headerSessionId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );

    fireEvent.click(screen.getByRole("button", { name: "役に立った" }));
    expect(
      screen.getByText(
        "ありがとうございます。いただいた声を改善に活かします。",
      ),
    ).toBeInTheDocument();

    const feedbackEvent = tracked.find(
      (item) => item.event === "feedback_submitted",
    );
    expect(feedbackEvent).toMatchObject({
      event: "feedback_submitted",
      sessionId: headerSessionId,
      roleId: "running-coach",
      mode: "ai",
      rating: "helpful",
    });

    fireEvent.click(screen.getByRole("button", { name: "最初から" }));
    expect(tracked.some((item) => item.event === "session_reset")).toBe(true);
    expect(
      screen.queryByText(
        "ありがとうございます。いただいた声を改善に活かします。",
      ),
    ).not.toBeInTheDocument();
  });

  it("supports needs_work reason chips and never leaks custom free-text in telemetry", async () => {
    const tracked: ClientTelemetryEvent[] = [];
    const secretText = "絶対にログへ出してはいけない個人の悩み";

    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as LifeCounselorRequest;
      return new Response(
        JSON.stringify({
          note: buildRuleBasedLifeCounselorNote(body),
          mode: "rule_based",
          generatedAt: "2026-12-28T12:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    render(<App onTrackEvent={(event) => tracked.push(event)} />);
    fireEvent.click(screen.getByRole("button", { name: /相談役のたっちゃん/ }));
    fireEvent.click(screen.getByRole("button", { name: "仕事・キャリア" }));
    fireEvent.click(
      screen.getByRole("button", { name: "迷っていて決断できない" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "眠れていて生活リズムは大丈夫" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    fireEvent.change(screen.getByLabelText("いま一番ひっかかっていること"), {
      target: { value: secretText },
    });
    fireEvent.click(screen.getByRole("button", { name: "送信する" }));
    fireEvent.click(screen.getByRole("button", { name: "頭の中を整理したい" }));
    fireEvent.click(
      screen.getByRole("button", { name: "温かく整理してほしい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "もう少し" }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "もう少し" }));
    expect(
      screen.getByRole("button", { name: "長い・読みづらい" }),
    ).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "戻る" }));
    expect(screen.getByRole("button", { name: "もう少し" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "もう少し" }));
    fireEvent.click(
      screen.getByRole("button", { name: "自分の状況に合わない" }),
    );

    expect(
      screen.getByText(
        "ありがとうございます。いただいた声を改善に活かします。",
      ),
    ).toBeInTheDocument();

    const serialized = JSON.stringify(tracked);
    expect(serialized).not.toContain(secretText);
    expect(
      tracked.find((item) => item.event === "custom_input_submitted"),
    ).toMatchObject({
      event: "custom_input_submitted",
      roleId: "life-counselor",
      step: "ask_life_worry",
      lengthBucket: "11-30",
    });
    expect(
      tracked.filter((item) => item.event === "feedback_submitted"),
    ).toHaveLength(1);
    expect(
      tracked.find((item) => item.event === "feedback_submitted"),
    ).toMatchObject({
      event: "feedback_submitted",
      roleId: "life-counselor",
      mode: "rule_based",
      rating: "needs_work",
      reason: "off_target",
    });

    const beforeResetSessionId = tracked.find(
      (item) => item.event === "feedback_submitted",
    )?.sessionId;
    fireEvent.click(screen.getByRole("button", { name: "最初から" }));
    fireEvent.click(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    );
    const afterResetSelect = [...tracked]
      .reverse()
      .find((item) => item.event === "role_selected");
    expect(afterResetSelect?.sessionId).not.toBe(beforeResetSessionId);
  });

  it("renders welcome shift cards, intake summary chips, Escape close on custom input, and card-header copy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const tracked: ClientTelemetryEvent[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
      return createRunningResponse(body, "ai");
    });

    render(<App onTrackEvent={(event) => tracked.push(event)} />);

    expect(
      screen.getByText("必要なときだけ、たっちゃんを少し借りてみませんか。"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "追い込みすぎず、長く楽しく伸ばす方針で練習メニューやレース調整を一緒に組み立てます。",
      ),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    fireEvent.click(screen.getByRole("button", { name: "10km" }));

    const recap = screen.getByRole("list", { name: "ここまでの選択内容" });
    expect(recap).toHaveTextContent("市民ランナー");
    expect(recap).toHaveTextContent("10km");

    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    fireEvent.keyDown(
      screen.getByLabelText("現在の走力（タイムや普段のペース）"),
      {
        key: "Escape",
        isComposing: true,
      },
    );
    expect(
      screen.getByLabelText("現在の走力（タイムや普段のペース）"),
    ).toBeInTheDocument();

    fireEvent.keyDown(
      screen.getByLabelText("現在の走力（タイムや普段のペース）"),
      {
        key: "Escape",
      },
    );
    expect(
      screen.getByRole("button", { name: "自分で入力する" }),
    ).toHaveFocus();

    fireEvent.click(
      screen.getByRole("button", {
        name: "10km 42〜48分（キロ4分15秒〜4分50秒）",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "まだない・分からない" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "40〜60km" }));
    fireEvent.click(
      screen.getByRole("button", { name: "1〜3か月先（積み上げ期）" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "週4回" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "週末（土・日）にロング・メインを置く",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "週2回（速め＋遅め/ロング）" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "時期・距離でおまかせ（ピーキングファネル）",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "余裕あり" }));
    fireEvent.click(screen.getByRole("button", { name: "特になし" }));
    fireEvent.click(screen.getByRole("button", { name: "ロード中心" }));
    fireEvent.click(
      screen.getByRole("button", { name: "続けるリズムを作りたい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    const cardCopyLabel = "たっちゃんからの週間メニュー納品書をコピー";
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: cardCopyLabel }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: cardCopyLabel }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: `${cardCopyLabel}済み` }),
      ).toBeInTheDocument();
    });
    expect(writeText.mock.calls[0]?.[0]).toContain(
      "【レンタルたっちゃん｜陸上コーチ週間メニュー】",
    );
    expect(tracked.some((item) => item.event === "deliverable_copied")).toBe(
      true,
    );
  });

  it("keeps dock copy status scoped to latest deliverable when copying an older card", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
      return createRunningResponse(body, "rule_based");
    });

    render(<App onTrackEvent={vi.fn()} />);
    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    const cardCopyLabel = "たっちゃんからの週間メニュー納品書をコピー";
    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: cardCopyLabel }),
      ).toHaveLength(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "もう少し軽めにする" }));
    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: cardCopyLabel }),
      ).toHaveLength(2);
    });

    const [olderCardCopy] = screen.getAllByRole("button", {
      name: cardCopyLabel,
    });
    if (!olderCardCopy) {
      throw new Error("expected older card copy button");
    }
    fireEvent.click(olderCardCopy);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: `${cardCopyLabel}済み` }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "メニューをコピー" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "コピーしました" }),
    ).not.toBeInTheDocument();
  });

  it("scrolls to appended welcome grid on back_to_roles and to top on reset", async () => {
    const scrollToSpy = vi.fn();
    const scrollIntoViewSpy = vi.fn();
    const origScrollTo = Element.prototype.scrollTo;
    const origScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollTo = scrollToSpy;
    Element.prototype.scrollIntoView = scrollIntoViewSpy;

    try {
      vi.spyOn(globalThis, "fetch").mockImplementationOnce(
        async (_url, init) => {
          const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
          return createRunningResponse(body, "rule_based");
        },
      );

      render(<App onTrackEvent={vi.fn()} />);
      advanceRunningToNoteStep();
      fireEvent.click(
        screen.getByRole("button", { name: "特になし（おまかせ）" }),
      );
      await waitFor(() => {
        expect(
          screen.getByText("たっちゃんからの週間メニュー納品書"),
        ).toBeInTheDocument();
      });

      scrollToSpy.mockClear();
      scrollIntoViewSpy.mockClear();
      fireEvent.click(
        screen.getByRole("button", { name: "別のたっちゃんを選ぶ" }),
      );
      expect(scrollToSpy).not.toHaveBeenCalled();
      expect(scrollIntoViewSpy).toHaveBeenCalledWith(
        expect.objectContaining({ block: "start" }),
      );

      scrollToSpy.mockClear();
      scrollIntoViewSpy.mockClear();
      fireEvent.click(screen.getByRole("button", { name: "最初から" }));
      expect(scrollToSpy).toHaveBeenCalledWith(
        expect.objectContaining({ top: 0 }),
      );
    } finally {
      Element.prototype.scrollTo = origScrollTo;
      Element.prototype.scrollIntoView = origScrollIntoView;
    }
  });

  it("contains sr-only legend and chat history within the 100dvh shell after delivering a tutor sheet", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as WhylyTutorRequest;
      return new Response(
        JSON.stringify({
          plan: buildRuleBasedWhylyTutorPlan(body),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const { container } = render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /家庭教師のたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "数学" }));
    fireEvent.click(
      screen.getByRole("button", { name: "一次関数のグラフと傾き" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "公式やルールの意味がしっくりこない",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "1ステップずつ順番に" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "ふだんの予習・復習" }));
    fireEvent.click(
      screen.getByRole("button", { name: "授業は聞いたけど曖昧" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("家庭教師たっちゃんのステップ解説シート"),
      ).toBeInTheDocument();
    });

    const appShell = container.firstElementChild;
    expect(appShell).toHaveClass("h-dvh", "overflow-hidden");
    expect(appShell).not.toHaveClass("overflow-x-clip");

    const logEl = screen.getByRole("log");
    expect(logEl).toHaveClass("relative", "overflow-y-auto");

    const feedbackGroup = screen.getByRole("group", {
      name: "回答のフィードバック",
    });
    expect(feedbackGroup).toHaveClass("relative");

    const srOnlyInsideLog = Array.from(logEl.querySelectorAll(".sr-only"));
    expect(srOnlyInsideLog.length).toBeGreaterThan(0);
    for (const el of srOnlyInsideLog) {
      expect(el.parentElement?.closest(".relative")).not.toBeNull();
      expect(
        logEl.contains(el.parentElement?.closest(".relative") ?? null),
      ).toBe(true);
    }
  });

  it("supports opt-in device-local history drawer (default off, excludes whyly-tutor, restores saved deliverable, and triggers print)", async () => {
    let sawSinglePrintMode = false;
    let sawTutorDetailsOpenDuringPrint = false;
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {
      const target = document.querySelector('[data-print-target="true"]');
      sawSinglePrintMode =
        document.querySelector('[data-print-mode="single"]') !== null &&
        target !== null;
      const details = target
        ? Array.from(target.querySelectorAll("details"))
        : [];
      if (details.length > 0) {
        sawTutorDetailsOpenDuringPrint = details.every((el) => el.open);
      }
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      if (String(url).includes("running-coach")) {
        const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
        return createRunningResponse(body, "rule_based");
      }
      const body = JSON.parse(String(init?.body)) as WhylyTutorRequest;
      return new Response(
        JSON.stringify({
          plan: buildRuleBasedWhylyTutorPlan(body),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    render(<App onTrackEvent={vi.fn()} />);
    const historyTrigger = screen.getByRole("button", { name: /履歴/ });
    fireEvent.click(historyTrigger);

    const toggle = await screen.findByRole("switch", {
      name: "新しい回答を端末に保存",
    });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(historyTrigger).toHaveFocus();

    // Deliver running-coach -> auto-saved to local history.
    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });

    // Print button commits single-card target synchronously and resets on afterprint.
    fireEvent.click(
      screen.getByRole("button", {
        name: "たっちゃんからの週間メニュー納品書を印刷・PDF保存",
      }),
    );
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(sawSinglePrintMode).toBe(true);
    act(() => {
      window.dispatchEvent(new Event("afterprint"));
    });
    expect(document.querySelector('[data-print-mode="single"]')).toBeNull();

    // Deliver whyly-tutor -> must NOT be auto-saved even with history ON.
    fireEvent.click(
      screen.getByRole("button", { name: "別のたっちゃんを選ぶ" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /家庭教師のたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "数学" }));
    fireEvent.click(
      screen.getByRole("button", { name: "一次関数のグラフと傾き" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "公式やルールの意味がしっくりこない",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "1ステップずつ順番に" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "ふだんの予習・復習" }));
    fireEvent.click(
      screen.getByRole("button", { name: "授業は聞いたけど曖昧" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("家庭教師たっちゃんのステップ解説シート"),
      ).toBeInTheDocument();
    });

    // Closed <details> expand during print and restore on afterprint.
    const hintDetails = screen.getByText("ヒントを見る").closest("details");
    expect(hintDetails).not.toHaveAttribute("open");
    fireEvent.click(
      screen.getByRole("button", {
        name: "家庭教師たっちゃんのステップ解説シートを印刷・PDF保存",
      }),
    );
    expect(sawTutorDetailsOpenDuringPrint).toBe(true);
    act(() => {
      window.dispatchEvent(new Event("afterprint"));
    });
    expect(hintDetails).not.toHaveAttribute("open");

    // Open drawer -> only running-coach entry is saved (count = 1).
    fireEvent.click(screen.getByRole("button", { name: "最初から" }));
    fireEvent.click(screen.getByRole("button", { name: /履歴/ }));
    expect(
      screen.getByRole("list", { name: "保存済みの相談履歴" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /をひらいて見返す$/ }),
    ).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: /をひらいて見返す$/ }));
    expect(
      screen.getByText("たっちゃんからの週間メニュー納品書"),
    ).toBeInTheDocument();
    // Restored deliverable hides adjust button (no fabricated default request) and omits Condition line on copy.
    expect(
      screen.queryByRole("button", { name: "もう少し軽めにする" }),
    ).not.toBeInTheDocument();

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    fireEvent.click(screen.getByRole("button", { name: "メニューをコピー" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0]?.[0]).not.toContain("条件:");

    // Single-item delete keeps focus inside dialog and updates remaining state.
    fireEvent.click(screen.getByRole("button", { name: /履歴/ }));
    fireEvent.click(screen.getByRole("button", { name: /を削除$/ }));
    expect(
      screen.getByText("保存された履歴はまだありません"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "履歴パネルを閉じる" }),
    ).toHaveFocus();
  });

  it("keeps life-counselor out of history and restores automation-engineer without fabricated defaults", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      if (String(url).includes("life-counselor")) {
        const body = JSON.parse(String(init?.body)) as LifeCounselorRequest;
        return new Response(
          JSON.stringify({
            note: buildRuleBasedLifeCounselorNote(body),
            mode: "rule_based",
            generatedAt: "2026-12-29T00:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      const body = JSON.parse(String(init?.body)) as AutomationEngineerRequest;
      return new Response(
        JSON.stringify({
          blueprint: buildRuleBasedAutomationBlueprint(body),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /履歴/ }));
    fireEvent.click(
      await screen.findByRole("switch", { name: "新しい回答を端末に保存" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "履歴パネルを閉じる" }),
    );

    // life-counselor must NOT be saved.
    fireEvent.click(screen.getByRole("button", { name: /相談役のたっちゃん/ }));
    fireEvent.click(screen.getByRole("button", { name: "仕事・キャリア" }));
    fireEvent.click(
      screen.getByRole("button", { name: "迷っていて決断できない" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "眠れていて生活リズムは大丈夫" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    fireEvent.change(screen.getByLabelText("いま一番ひっかかっていること"), {
      target: { value: "今の働き方を見直したい" },
    });
    fireEvent.click(screen.getByRole("button", { name: "送信する" }));
    fireEvent.click(screen.getByRole("button", { name: "頭の中を整理したい" }));
    fireEvent.click(
      screen.getByRole("button", { name: "温かく整理してほしい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("相談役たっちゃんの整理ノート"),
      ).toBeInTheDocument();
    });

    // automation-engineer IS saved.
    fireEvent.click(
      screen.getByRole("button", { name: "別のたっちゃんを選ぶ" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /仕組み化担当のたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "開発・AIツール連携" }));
    fireEvent.click(screen.getByRole("button", { name: "1人で運用" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "プログラムや自作ツールを一部使っている",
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
      screen.getByRole("button", { name: "週に数回（30分〜2時間）" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "チーム内・自分だけのメモ" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("仕組み化担当たっちゃんのシンプル設計メモ"),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "最初から" }));
    fireEvent.click(screen.getByRole("button", { name: /履歴/ }));
    expect(
      screen.getAllByRole("button", { name: /をひらいて見返す$/ }),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /をひらいて見返す$/ }));
    expect(
      screen.queryByRole("button", { name: "もっとシンプルにする" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "設計メモをコピー" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0]?.[0]).not.toContain("条件:");
    expect(writeText.mock.calls[0]?.[0]).not.toContain("困りごと:");
  });

  it("supports ?role= deep links, ignores invalid values safely, and exports .ics only for running-coach", async () => {
    window.history.replaceState(
      null,
      "",
      "/?role=running-coach&utm_source=test",
    );
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
      return createRunningResponse(body, "rule_based");
    });

    const createObjectUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:running-ics");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const tracked: ClientTelemetryEvent[] = [];

    render(<App onTrackEvent={(event) => tracked.push(event)} />);
    // Deep link lands directly on running-coach Q1 (keeps utm_source) without emitting synthetic role_selected.
    expect(screen.getByText("質問 1 / 15")).toBeInTheDocument();
    expect(window.location.search).toBe("?role=running-coach&utm_source=test");
    expect(tracked.some((e) => e.event === "role_selected")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    fireEvent.click(screen.getByRole("button", { name: "10km" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "10km 42〜48分（キロ4分15秒〜4分50秒）",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "まだない・分からない" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "40〜60km" }));
    fireEvent.click(
      screen.getByRole("button", { name: "1〜3か月先（積み上げ期）" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "週4回" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "週末（土・日）にロング・メインを置く",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "週2回（速め＋遅め/ロング）" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "時期・距離でおまかせ（ピーキングファネル）",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "余裕あり" }));
    fireEvent.click(screen.getByRole("button", { name: "特になし" }));
    fireEvent.click(screen.getByRole("button", { name: "ロード中心" }));
    fireEvent.click(
      screen.getByRole("button", { name: "続けるリズムを作りたい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "たっちゃんからの週間メニュー納品書をカレンダーに追加",
      }),
    );
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    const blobArg = createObjectUrlSpy.mock.calls[0]?.[0];
    expect(blobArg).toBeInstanceOf(Blob);
    expect((blobArg as Blob).type).toContain("text/calendar");

    // Reset removes ?role= while preserving utm_source.
    fireEvent.click(screen.getByRole("button", { name: "最初から" }));
    expect(window.location.search).toBe("?utm_source=test");

    cleanup();
    window.history.replaceState(null, "", "/?role=unknown-role");
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as WhylyTutorRequest;
      return new Response(
        JSON.stringify({
          plan: buildRuleBasedWhylyTutorPlan(body),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    render(<App onTrackEvent={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん.*出勤可能/ }),
    ).toBeInTheDocument();
    expect(window.location.search).toBe("");

    // whyly-tutor deliverable must NOT show the .ics export button.
    fireEvent.click(
      screen.getByRole("button", { name: /家庭教師のたっちゃん/ }),
    );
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
    fireEvent.click(screen.getByRole("button", { name: "ふだんの予習・復習" }));
    fireEvent.click(
      screen.getByRole("button", { name: "授業は聞いたけど曖昧" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("家庭教師たっちゃんのステップ解説シート"),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: /カレンダーに追加/ }),
    ).not.toBeInTheDocument();
  });

  it("renders grounded appliedPrinciples chips and opens TatchanGuideModal from welcome/header with Escape focus return", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
      return new Response(
        JSON.stringify({
          plan: buildRuleBasedRunningPlan(body),
          mode: "ai",
          generatedAt: "2026-12-29T12:00:00.000Z",
          appliedPrinciples: [
            {
              id: "mem-rc-008",
              kind: "constraint",
              content:
                "張りや違和感が出たら『まだ走れるか』ではなく『悪化させず明日も走れるか』で止める。",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    render(<App onTrackEvent={vi.fn()} />);

    const welcomeGuideBtn = screen.getByRole("button", {
      name: /たっちゃんのトリセツを見る/,
    });
    fireEvent.click(welcomeGuideBtn);
    const dialog = await screen.findByRole("dialog", {
      name: "たっちゃんのトリセツ",
    });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent("mem-v13");
    expect(dialog).toHaveTextContent("あらかじめお伝えしておくこと");
    expect(dialog).toHaveTextContent("保存しません");

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "たっちゃんのトリセツ" }),
    ).not.toBeInTheDocument();
    expect(welcomeGuideBtn).toHaveFocus();

    const headerGuideBtn = screen.getByRole("button", {
      name: "たっちゃんのトリセツ",
    });
    fireEvent.click(headerGuideBtn);
    fireEvent.click(screen.getByRole("button", { name: "トリセツを閉じる" }));
    expect(headerGuideBtn).toHaveFocus();

    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("今回反映したたっちゃんの考え方"),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(
        "張りや違和感が出たら『まだ走れるか』ではなく『悪化させず明日も走れるか』で止める。",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("守る線")).toBeInTheDocument();
  });

  it("opens public-safe share strip, copies canonical URL, tracks share_clicked, and closes on Escape", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const tracked: ClientTelemetryEvent[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
      return createRunningResponse(body, "rule_based");
    });

    render(<App onTrackEvent={(event) => tracked.push(event)} />);
    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });

    const shareToggle = screen.getByRole("button", {
      name: "たっちゃんからの週間メニュー納品書の案内リンクを共有",
    });
    fireEvent.click(shareToggle);

    const shareGroup = screen.getByRole("group", { name: "共有メニュー" });
    expect(shareGroup).toHaveTextContent(
      "相談内容は共有されず、シフトの案内リンクのみ共有されます",
    );
    expect(screen.getByRole("link", { name: "Xで共有" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    expect(screen.getByRole("link", { name: "LINEで共有" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );

    fireEvent.click(screen.getByRole("button", { name: "URLをコピー" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "URLをコピー済み" }),
      ).toBeInTheDocument();
    });
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/?role=running-coach`,
    );
    expect(tracked).toContainEqual(
      expect.objectContaining({
        event: "share_clicked",
        roleId: "running-coach",
        channel: "copy_link",
      }),
    );

    fireEvent.keyDown(shareGroup, { key: "Escape", isComposing: true });
    expect(
      screen.getByRole("group", { name: "共有メニュー" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(shareGroup, { key: "Escape" });
    expect(
      screen.queryByRole("group", { name: "共有メニュー" }),
    ).not.toBeInTheDocument();
    expect(shareToggle).toHaveFocus();

    // Clipboard failure shows alert without emitting share_clicked.
    const countBeforeFail = tracked.filter(
      (e) => e.event === "share_clicked",
    ).length;
    writeText.mockRejectedValueOnce(new Error("Clipboard denied"));
    fireEvent.click(shareToggle);
    fireEvent.click(screen.getByRole("button", { name: "URLをコピー" }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "リンクのコピーに失敗しました。",
      );
    });
    expect(tracked.filter((e) => e.event === "share_clicked")).toHaveLength(
      countBeforeFail,
    );
  });

  it("tracks pricing_viewed and request_page_viewed lazily without firing on / mount and clears prefill on exit", async () => {
    const tracked: ClientTelemetryEvent[] = [];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ configured: false, planTier: "free" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(<App onTrackEvent={(event) => tracked.push(event)} />);
    expect(tracked.some((e) => e.event === "pricing_viewed")).toBe(false);
    expect(tracked.some((e) => e.event === "request_page_viewed")).toBe(false);

    fireEvent.click(screen.getByRole("link", { name: "料金プラン" }));
    expect(tracked.filter((e) => e.event === "pricing_viewed")).toHaveLength(1);

    fireEvent.click(
      await screen.findByRole("button", { name: "直接依頼フォームへ" }),
    );
    expect(tracked.filter((e) => e.event === "request_page_viewed")).toEqual([
      expect.objectContaining({
        event: "request_page_viewed",
        roleId: null,
      }),
    ]);
  });

  it("shows cross-shift suggestions after normal delivery, switches role cleanly, and hides them on high-distress life-counselor", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockImplementationOnce(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
        return createRunningResponse(body, "rule_based");
      })
      .mockImplementationOnce(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as LifeCounselorRequest;
        return new Response(
          JSON.stringify({
            note: buildRuleBasedLifeCounselorNote(body),
            mode: "rule_based",
            generatedAt: "2026-12-29T12:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      });

    render(<App onTrackEvent={vi.fn()} />);
    advanceRunningToNoteStep();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });

    const suggestionNav = screen.getByRole("complementary", {
      name: "ほかの役割も試す",
    });
    fireEvent.click(
      within(suggestionNav).getByRole("button", {
        name: "相談役のたっちゃん",
      }),
    );
    expect(screen.getByText("質問 1 / 7")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "疲れ・燃え尽き" }));
    fireEvent.click(
      screen.getByRole("button", { name: "かなり疲れていて、限界に近い" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "睡眠や食欲など生活の土台が崩れ始めている",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "気力が湧かず、好きだったことにも手が伸びない",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "まずは話を聞いてほしい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "温かく整理してほしい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("相談役たっちゃんの整理ノート"),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("complementary", { name: "ほかの役割も試す" }),
    ).not.toBeInTheDocument();
  });

  it("supports chip jump-back, zero-fetch sample preview, one-tap follow-up, and aiUsage remaining badge", async () => {
    const tracked: ClientTelemetryEvent[] = [];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          plan: buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST),
          mode: "ai",
          generatedAt: "2026-12-29T00:00:00.000Z",
          aiUsage: { used: 2, limit: 3, planTier: "free" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<App onTrackEvent={(event) => tracked.push(event)} />);

    // Welcome shows free/duration meta and zero-fetch sample preview.
    expect(
      screen.getAllByText(/無料・約(?:1(?:〜2)?|2)分/).length,
    ).toBeGreaterThanOrEqual(4);
    fireEvent.click(screen.getByRole("button", { name: /サンプルを1つ見る/ }));
    expect(
      screen.getByText("サンプル表示（AI作成回数は使いません）"),
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Start real consultation from sample CTA, then jump straight back via summary chip.
    fireEvent.click(
      screen.getByRole("button", { name: "この役割で自分用に相談する" }),
    );
    expect(screen.getByText("質問 1 / 15")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    fireEvent.click(screen.getByRole("button", { name: "10km" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "10km 42〜48分（キロ4分15秒〜4分50秒）",
      }),
    );
    expect(screen.getByText("質問 4 / 15")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "10km（タップして選び直す）" }),
    );
    expect(screen.getByText("質問 2 / 15")).toBeInTheDocument();
    expect(tracked).toContainEqual(
      expect.objectContaining({
        event: "step_back",
        step: "ask_season_best",
      }),
    );

    // Complete intake and verify aiUsage badge + follow-up chip.
    fireEvent.click(screen.getByRole("button", { name: "5000m" }));
    fireEvent.click(screen.getByRole("button", { name: "5000m 20分〜23分" }));
    fireEvent.click(
      screen.getByRole("button", { name: "まだない・分からない" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "40〜60km" }));
    fireEvent.click(
      screen.getByRole("button", { name: "1〜3か月先（積み上げ期）" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "週4回" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "週末（土・日）にロング・メインを置く",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "週2回（速め＋遅め/ロング）" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "時期・距離でおまかせ（ピーキングファネル）",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "余裕あり" }));
    fireEvent.click(screen.getByRole("button", { name: "特になし" }));
    fireEvent.click(screen.getByRole("button", { name: "ロード中心" }));
    fireEvent.click(
      screen.getByRole("button", { name: "続けるリズムを作りたい" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("本日の AI 作成: あと 1 回（2 / 3 回）"),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "忙しい日の短縮版にする" }),
    );
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
    const secondBody = JSON.parse(
      String(fetchSpy.mock.calls[1]?.[1]?.body),
    ) as { note: string };
    expect(secondBody.note).toContain("短縮版");
  });

  it("lets HistoryDrawer start a fresh consultation for a saved shift even from mid-intake", async () => {
    window.localStorage.setItem("rental_tatchan_history_enabled_v1", "true");
    window.localStorage.setItem(
      "rental_tatchan_history_v1",
      JSON.stringify([
        {
          schemaVersion: 1,
          id: "hist-1",
          roleId: "automation-engineer",
          title: "最小自動化プラン",
          savedAt: "2026-12-29T01:00:00.000Z",
          response: {
            mode: "rule_based",
            generatedAt: "2026-12-29T01:00:00.000Z",
            blueprint: buildRuleBasedAutomationBlueprint({
              domain: "dev_mcp",
              teamScale: "solo",
              currentTool: "manual_code",
              painPoint: "手動デプロイ",
              techComfort: "developer",
              budgetPolicy: "free_first",
              note: "",
            }),
          },
        },
      ]),
    );
    const tracked: ClientTelemetryEvent[] = [];
    render(<App onTrackEvent={(event) => tracked.push(event)} />);

    // Enter running-coach Q2 (mid-intake) where normal select_role quick replies are blocked.
    fireEvent.click(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    expect(screen.getByText("質問 2 / 15")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /履歴/ }));
    fireEvent.click(
      screen.getByRole("button", { name: /で新しく相談する（履歴/ }),
    );
    expect(screen.getByText("質問 1 / 9")).toBeInTheDocument();
    expect(tracked).toContainEqual(
      expect.objectContaining({
        event: "role_selected",
        roleId: "automation-engineer",
      }),
    );
  });

  it("supports quick-mode toggle (6 steps) and 1-tap redo-by-reason after feedback", async () => {
    const mockPlan = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      currentLevel: "10km 45分",
    });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            plan: mockPlan,
            mode: "rule_based",
            generatedAt: "2026-12-31T00:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );

    render(<App onTrackEvent={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    );
    expect(screen.getByText("質問 1 / 15")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "さくっと版（6問）" }));
    expect(screen.getByText("質問 1 / 6")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "さくっと版（6問）" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    fireEvent.click(screen.getByRole("button", { name: "10km" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "10km 42〜48分（キロ4分15秒〜4分50秒）",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "週4回" }));
    fireEvent.click(screen.getByRole("button", { name: "余裕あり" }));
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "もう少し" }));
    fireEvent.click(screen.getByRole("button", { name: "少しむずかしい" }));
    const redoBtn = screen.getByRole("button", {
      name: "この理由を反映して作り直す",
    });
    fireEvent.click(redoBtn);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
    const redoBody = JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body)) as {
      fatigueLevel: string;
      note: string;
    };
    expect(redoBody.fatigueLevel).toBe("high");
    expect(redoBody.note).toContain("1段階下げて");
  });
});
