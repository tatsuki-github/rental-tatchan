import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "./App.tsx";

afterEach(() => {
  cleanup();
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

  it("shows and dismisses selection feedback when a shift card is clicked", () => {
    render(<App />);

    const hireButton = screen.getByRole("button", {
      name: "このたっちゃんを雇う",
    });
    fireEvent.click(hireButton);

    expect(screen.getByText("シフト選択中")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    expect(screen.queryByText("シフト選択中")).not.toBeInTheDocument();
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
