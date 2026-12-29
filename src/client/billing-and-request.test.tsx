import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SUBSCRIPTION_SUMMARY } from "../shared/billing.ts";
import { DirectRequestView } from "./components/DirectRequestView.tsx";
import { PricingView } from "./components/PricingView.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PricingView & DirectRequestView", () => {
  it("exposes Customer Portal button on past_due even when checkout is disabled", () => {
    render(
      <PricingView
        subscription={{
          ...DEFAULT_SUBSCRIPTION_SUMMARY,
          configured: false,
          syncConfigured: true,
          planTier: "free",
          status: "past_due",
        }}
        onRefreshSubscription={async () => undefined}
        onNavigate={() => undefined}
      />,
    );

    expect(screen.getByText(/お支払いの確認が必要です/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "お支払い方法を更新・契約管理" }),
    ).toBeInTheDocument();
  });

  it("rejects non-Stripe redirect URLs returned from checkout API", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ url: "https://evil.example/steal" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <PricingView
        subscription={{
          ...DEFAULT_SUBSCRIPTION_SUMMARY,
          configured: true,
        }}
        onRefreshSubscription={async () => undefined}
        onNavigate={() => undefined}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /月額 ¥480 で申し込む/ }),
    );
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "決済画面を開けませんでした",
      );
    });
  });

  it("keeps summary textarea when cleared by backspace and preserves idempotencyKey across network error retries", async () => {
    const sentKeys: string[] = [];
    vi.spyOn(globalThis, "fetch")
      .mockImplementationOnce(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as {
          idempotencyKey: string;
        };
        sentKeys.push(body.idempotencyKey);
        throw new TypeError("Network offline");
      })
      .mockImplementationOnce(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as {
          idempotencyKey: string;
        };
        sentKeys.push(body.idempotencyKey);
        return new Response(
          JSON.stringify({ accepted: true, referenceId: "REQ-RETRY001" }),
          { status: 202, headers: { "Content-Type": "application/json" } },
        );
      });

    render(
      <DirectRequestView
        prefill={{
          roleId: "running-coach",
          kind: "coaching",
          summary: "A",
        }}
        onClearPrefill={() => undefined}
        onNavigate={() => undefined}
      />,
    );

    const summaryBox = screen.getByLabelText(
      "AI画面から引き継いだ相談サマリー（編集・削除可）",
    );
    fireEvent.change(summaryBox, { target: { value: "" } });
    expect(summaryBox).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/お名前/), {
      target: { value: "たなか" },
    });
    fireEvent.change(screen.getByLabelText(/返信用メールアドレス/), {
      target: { value: "tanaka@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/相談・依頼内容/), {
      target: { value: "練習メニューについて直接相談したいです。" },
    });

    fireEvent.click(screen.getByRole("button", { name: "専用窓口へ送信する" }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("通信に失敗しました");
    });

    fireEvent.click(screen.getByRole("button", { name: "専用窓口へ送信する" }));
    await waitFor(() => {
      expect(screen.getByText("REQ-RETRY001")).toBeInTheDocument();
    });
    expect(sentKeys).toHaveLength(2);
    expect(sentKeys[0]).toBe(sentKeys[1]);
  });
});
