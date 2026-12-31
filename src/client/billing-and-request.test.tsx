import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SUBSCRIPTION_SUMMARY } from "../shared/billing.ts";
import { PricingView } from "./components/PricingView.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PricingView", () => {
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
});
