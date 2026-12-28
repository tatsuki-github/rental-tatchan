import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type RunningCoachRequest,
  buildRuleBasedRunningPlan,
} from "../shared/running-coach.ts";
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

function createPlanResponse(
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

function advanceToNoteStepWithQuickReplies() {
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

describe("App (choice-driven chat UI)", () => {
  it("renders initial coach greeting and role selection chips with status badges", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { name: "レンタルたっちゃん" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("log")).toHaveTextContent("やあ、たっちゃんです");
    expect(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん.*出勤可能/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /家庭教師のたっちゃん.*準備中/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /仕組み化担当のたっちゃん.*準備中/ }),
    ).toBeInTheDocument();
  });

  it("shows coming_soon message in chat and allows returning to role selection", () => {
    render(<App />);

    fireEvent.click(
      screen.getByRole("button", { name: /家庭教師のたっちゃん/ }),
    );

    expect(screen.getByRole("log")).toHaveTextContent(
      "現在準備中です。オープンしたら、こんな相談ができる予定だよ。",
    );
    expect(
      screen.getByRole("button", { name: /陸上コーチのたっちゃんを試す/ }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "別のたっちゃんを選ぶ" }),
    );
    expect(
      screen.getByRole("button", { name: /仕組み化担当のたっちゃん/ }),
    ).toBeInTheDocument();
  });

  it("completes the full intake using quick replies only, delivers plan, and copies text", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
        return createPlanResponse(body);
      });

    render(<App />);
    advanceToNoteStepWithQuickReplies();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body),
    ) as RunningCoachRequest;
    expect(sent).toEqual({
      runnerCategory: "citizen",
      targetDistance: "10km",
      currentLevel: "10km 42〜48分（キロ4分15秒〜4分50秒）",
      weeklySessions: 4,
      fatigueLevel: "low",
      note: "",
    });

    fireEvent.click(screen.getByRole("button", { name: "メニューをコピー" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "コピーしました" }),
      ).toBeInTheDocument();
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain(
      "【レンタルたっちゃん｜陸上コーチ週間メニュー】",
    );
  });

  it("regenerates a lighter plan with one tap after delivery", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
        return createPlanResponse(body);
      });

    render(<App />);
    advanceToNoteStepWithQuickReplies();
    fireEvent.click(
      screen.getByRole("button", { name: "まずは楽しく継続したい" }),
    );

    await waitFor(() => {
      expect(
        screen.getAllByText("たっちゃんからの週間メニュー納品書"),
      ).toHaveLength(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "もう少し軽めにする" }));

    await waitFor(() => {
      expect(
        screen.getAllByText("たっちゃんからの週間メニュー納品書"),
      ).toHaveLength(2);
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const secondPayload = JSON.parse(
      String(fetchSpy.mock.calls[1]?.[1]?.body),
    ) as RunningCoachRequest;
    expect(secondPayload.fatigueLevel).toBe("moderate");
    expect(screen.getByRole("log")).toHaveTextContent(
      "疲労度を「ふつう」に合わせて少し軽めに組み直したよ。",
    );
  });

  it("opens inline custom input only on demand, validates empty input, and submits value", async () => {
    render(<App />);

    fireEvent.click(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "市民ランナー" }));
    fireEvent.click(screen.getByRole("button", { name: "10km" }));

    expect(
      screen.queryByLabelText("現在の走力（タイムや普段のペース）"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    const input = screen.getByLabelText("現在の走力（タイムや普段のペース）");
    expect(input).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "送信する" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "現在の走力（タイムや普段のペース）を入力するか",
    );

    fireEvent.click(screen.getByRole("button", { name: "選択肢に戻る" }));
    expect(
      screen.queryByLabelText("現在の走力（タイムや普段のペース）"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "自分で入力する" }),
    ).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    fireEvent.change(
      screen.getByLabelText("現在の走力（タイムや普段のペース）"),
      {
        target: { value: "10km 43分ちょうど" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "送信する" }));

    expect(screen.getByText("質問 4 / 6")).toBeInTheDocument();
    expect(screen.getByRole("log")).toHaveTextContent("10km 43分ちょうど");
  });

  it("goes back one step cleanly during intake", () => {
    render(<App />);

    fireEvent.click(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    );
    expect(screen.getByText("質問 1 / 6")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "中学生" }));
    expect(screen.getByText("質問 2 / 6")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "← 1つ戻る" }));
    expect(screen.getByText("質問 1 / 6")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "市民ランナー" }),
    ).toBeInTheDocument();
  });

  it("shows alert bubble on API error and retries with the exact original request", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "RATE_LIMIT_EXCEEDED",
              message: "少し時間をおいてからもう一度お試しください。",
            },
          }),
          { status: 429, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockImplementationOnce(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as RunningCoachRequest;
        return createPlanResponse(body, "ai");
      });

    render(<App />);
    advanceToNoteStepWithQuickReplies();
    fireEvent.click(
      screen.getByRole("button", { name: "特になし（おまかせ）" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "少し時間をおいてからもう一度お試しください。",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "もう一度試す" }));

    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("AI生成（たっちゃん監修）")).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[1]?.[1]?.body).toBe(
      fetchSpy.mock.calls[0]?.[1]?.body,
    );
  });

  it("handles malformed error bodies, malformed 200 payloads, and clipboard failures safely", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: vi.fn().mockRejectedValue(new Error("permission denied")),
      },
      configurable: true,
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              message: { nested: "bad" },
              details: [{ field: "x" }, "   "],
            },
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
        return createPlanResponse(body);
      });

    render(<App />);
    advanceToNoteStepWithQuickReplies();
    fireEvent.click(screen.getByRole("button", { name: "自分で入力する" }));
    fireEvent.change(screen.getByLabelText("ひとこと相談の内容"), {
      target: { value: "2週間後に記録会" },
    });
    fireEvent.click(screen.getByRole("button", { name: "送信する" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "メニューの作成に失敗しました。少し時間をおいてお試しください。",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "もう一度試す" }));
    await waitFor(() => {
      expect(screen.getByRole("log")).toHaveTextContent(
        "メニューデータの受け取りに失敗しました。",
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
  });

  it("aborts in-flight requests when reset and ignores late error responses", async () => {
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
    advanceToNoteStepWithQuickReplies();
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
    expect(
      screen.getByRole("button", { name: /陸上コーチのたっちゃん/ }),
    ).toBeInTheDocument();
  });

  it("renders empty state safely when no roles exist", () => {
    render(<App roles={[]} />);

    expect(
      screen.getByText("現在選べるシフトがありません。"),
    ).toBeInTheDocument();
    expect(screen.getByRole("log")).toHaveTextContent(
      "ただいま出勤できるシフトがないみたい",
    );
  });
});
