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
  it("exposes Customer Portal button and 要確認 badge on past_due even when checkout is disabled", async () => {
    const onTrackAction = vi.fn();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ url: "https://evil.example/portal" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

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
        onTrackAction={onTrackAction}
        onNavigate={() => undefined}
      />,
    );

    expect(screen.getByText("要確認")).toBeInTheDocument();
    expect(screen.queryByText("おすすめ")).not.toBeInTheDocument();
    expect(screen.getByText(/お支払いの確認が必要です/)).toBeInTheDocument();
    const portalBtn = screen.getByRole("button", {
      name: "お支払い方法を更新・契約管理",
    });
    expect(portalBtn).toBeInTheDocument();
    fireEvent.click(portalBtn);
    await waitFor(() => {
      expect(onTrackAction).toHaveBeenCalledWith("portal_clicked");
    });
  });

  it("rejects non-Stripe redirect URLs returned from checkout API and tracks checkout_clicked", async () => {
    const onTrackAction = vi.fn();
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
        onTrackAction={onTrackAction}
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
    expect(onTrackAction).toHaveBeenCalledWith("checkout_clicked");
  });

  it("keeps summary textarea when cleared by backspace, tracks request_submitted once, and preserves idempotencyKey across network error retries", async () => {
    const onRequestSubmitted = vi.fn();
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
        onRequestSubmitted={onRequestSubmitted}
        onNavigate={() => undefined}
      />,
    );

    const summaryBox = screen.getByLabelText(
      "チャットから引き継いだ相談メモ（編集・削除できます）",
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
    expect(onRequestSubmitted).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "専用窓口へ送信する" }));
    await waitFor(() => {
      expect(screen.getByText("REQ-RETRY001")).toBeInTheDocument();
    });
    expect(onRequestSubmitted).toHaveBeenCalledTimes(1);
    expect(onRequestSubmitted).toHaveBeenCalledWith("running-coach");
    expect(sentKeys).toHaveLength(2);
    expect(sentKeys[0]).toBe(sentKeys[1]);
  });

  it("suppresses request_submitted on duplicate responses and tracks sync code actions only on success", async () => {
    const onRequestSubmitted = vi.fn();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          accepted: true,
          duplicate: true,
          referenceId: "REQ-DUP01",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <DirectRequestView
        prefill={null}
        onClearPrefill={() => undefined}
        onRequestSubmitted={onRequestSubmitted}
        onNavigate={() => undefined}
      />,
    );
    fireEvent.change(screen.getByLabelText(/お名前/), {
      target: { value: "たなか" },
    });
    fireEvent.change(screen.getByLabelText(/返信用メールアドレス/), {
      target: { value: "tanaka@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/相談・依頼内容/), {
      target: { value: "重複送信時のテレメトリ抑止テストです。" },
    });
    fireEvent.click(screen.getByRole("button", { name: "専用窓口へ送信する" }));
    await waitFor(() => {
      expect(screen.getByText("REQ-DUP01")).toBeInTheDocument();
    });
    expect(onRequestSubmitted).not.toHaveBeenCalled();

    cleanup();
    const onTrackAction = vi.fn();
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "失敗" } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ syncCode: "RTCH-AAAA-BBBB-CCCC-DDDD" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ restored: true, planTier: "plus" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(
      <PricingView
        subscription={{
          ...DEFAULT_SUBSCRIPTION_SUMMARY,
          syncConfigured: true,
        }}
        onRefreshSubscription={async () => undefined}
        onTrackAction={onTrackAction}
        onNavigate={() => undefined}
      />,
    );

    const issueBtn = screen.getByRole("button", {
      name: "引き継ぎコードを発行する",
    });
    fireEvent.click(issueBtn);
    await waitFor(() => {
      expect(
        screen.queryByText("RTCH-AAAA-BBBB-CCCC-DDDD"),
      ).not.toBeInTheDocument();
    });
    expect(onTrackAction).not.toHaveBeenCalledWith("sync_code_issued");

    fireEvent.click(issueBtn);
    await waitFor(() => {
      expect(screen.getByText("RTCH-AAAA-BBBB-CCCC-DDDD")).toBeInTheDocument();
    });
    expect(onTrackAction).toHaveBeenCalledWith("sync_code_issued");

    fireEvent.change(screen.getByLabelText("引き継ぎコード"), {
      target: { value: "RTCH-AAAA-BBBB-CCCC-DDDD" },
    });
    fireEvent.click(screen.getByRole("button", { name: "復元" }));
    await waitFor(() => {
      expect(onTrackAction).toHaveBeenCalledWith("sync_code_restored");
    });
  });

  it("applies direct request menu card to kind/role and fills starter message only when empty", () => {
    render(
      <DirectRequestView
        prefill={null}
        onClearPrefill={() => undefined}
        onNavigate={() => undefined}
      />,
    );

    const messageBox = screen.getByLabelText(/相談・依頼内容/);
    fireEvent.click(
      screen.getByRole("button", { name: /手作業の省力化・ミニ仕組みづくり/ }),
    );
    expect(messageBox).toHaveValue(
      "今の手作業の流れを整理して、かんたんに自動化できるか相談したいです。",
    );

    // Switching menu before manual edit replaces the untouched starter message cleanly.
    fireEvent.click(
      screen.getByRole("button", { name: /学習・家庭教師スポット相談/ }),
    );
    expect(messageBox).toHaveValue(
      "つまずきやすい単元と学習の進め方について、一度相談したいです。",
    );

    fireEvent.change(messageBox, {
      target: { value: "自分が書いた具体的な相談文です。" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /練習メニュー添削・相談/ }),
    );
    expect(messageBox).toHaveValue("自分が書いた具体的な相談文です。");
  });
});
