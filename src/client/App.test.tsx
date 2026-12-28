import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  buildRuleBasedRunningPlan,
} from "../shared/running-coach.ts";
import { App } from "./App.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("App", () => {
  it("renders the hero heading and all three shift cards by default", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", {
        name: "必要なときだけ、「たっちゃん」を雇えるアプリ。",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("陸上コーチのたっちゃん")).toBeInTheDocument();
    expect(screen.getByText("家庭教師のたっちゃん")).toBeInTheDocument();
    expect(screen.getByText("仕組み化担当のたっちゃん")).toBeInTheDocument();
  });

  it("filters shift cards by status and updates aria-pressed", () => {
    render(<App />);

    const availableFilter = screen.getByRole("button", { name: /出勤可能/ });
    fireEvent.click(availableFilter);

    expect(availableFilter).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("陸上コーチのたっちゃん")).toBeInTheDocument();
    expect(screen.queryByText("家庭教師のたっちゃん")).not.toBeInTheDocument();
  });

  it("opens and closes the running coach workspace when hired", () => {
    render(<App />);

    fireEvent.click(
      screen.getByRole("button", { name: "このたっちゃんを雇う" }),
    );

    expect(
      screen.getByText("シフト出勤中｜陸上コーチのたっちゃん"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "週間メニューを依頼する" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    expect(
      screen.queryByText("シフト出勤中｜陸上コーチのたっちゃん"),
    ).not.toBeInTheDocument();
  });

  it("submits running coach intake and renders the 7-day deliverable", async () => {
    const plan = buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          plan,
          mode: "rule_based",
          generatedAt: "2026-12-28T12:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<App />);

    fireEvent.click(
      screen.getByRole("button", { name: "このたっちゃんを雇う" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "週間メニューを依頼する" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("たっちゃんからの週間メニュー納品書"),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(plan.weeklyTheme)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "メニューをコピー" }),
    ).toBeInTheDocument();
  });

  it("shows API error message and keeps form editable on failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "少し時間をおいてからもう一度お試しください。",
          },
        }),
        { status: 429, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<App />);

    fireEvent.click(
      screen.getByRole("button", { name: "このたっちゃんを雇う" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "週間メニューを依頼する" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "少し時間をおいてからもう一度お試しください。",
      );
    });
    expect(
      screen.getByRole("button", { name: "週間メニューを依頼する" }),
    ).toBeEnabled();
  });

  it("renders empty state and allows resetting filter when no roles exist", () => {
    render(<App roles={[]} />);

    expect(
      screen.getByText("条件に一致するシフトがまだありません。"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "すべてのシフトを表示" }),
    ).toBeInTheDocument();
  });
});
