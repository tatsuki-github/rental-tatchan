import { useEffect, useState } from "react";
import {
  type SubscriptionSummaryDto,
  isSubscriptionSummaryDto,
} from "../../shared/billing.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import { CheckIcon } from "./Icons.tsx";

interface CheckoutSuccessViewProps {
  readonly onSubscriptionUpdated: (summary: SubscriptionSummaryDto) => void;
  readonly onNavigate: (route: AppRoute) => void;
}

export function CheckoutSuccessView({
  onSubscriptionUpdated,
  onNavigate,
}: CheckoutSuccessViewProps) {
  const [status, setStatus] = useState<"checking" | "active" | "pending">(
    "checking",
  );

  useEffect(() => {
    let cancelled = false;
    let activeController: AbortController | null = null;
    let pendingTimer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        if (cancelled) {
          return;
        }
        activeController = new AbortController();
        try {
          const res = await fetch("/api/stripe/subscription", {
            cache: "no-store",
            signal: activeController.signal,
          });
          if (res.ok && !cancelled) {
            const raw = (await res.json()) as unknown;
            if (!cancelled && isSubscriptionSummaryDto(raw)) {
              onSubscriptionUpdated(raw);
              if (raw.planTier === "plus") {
                setStatus("active");
                return;
              }
            }
          }
        } catch {
          // Keep polling quietly on transient errors unless unmounted.
        }
        if (cancelled || attempt === 5) {
          break;
        }
        await new Promise<void>((resolve) => {
          pendingTimer = setTimeout(resolve, 1500);
        });
      }
      if (!cancelled) {
        setStatus("pending");
      }
    };

    void poll();
    return () => {
      cancelled = true;
      activeController?.abort();
      if (pendingTimer !== undefined) {
        clearTimeout(pendingTimer);
      }
    };
  }, [onSubscriptionUpdated]);

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-xl space-y-5">
        <section className="surface-card space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5 text-emerald-800">
            <CheckIcon className="h-6 w-6 shrink-0" />
            <h2 className="heading-tight text-lg font-bold text-slate-900">
              {status === "active"
                ? "レンタルたっちゃん Plus が有効になりました"
                : "お申し込みを受け付けました"}
            </h2>
          </div>

          <p className="text-sm leading-relaxed text-slate-700">
            {status === "active"
              ? "すぐに AI 生成の上限緩和（1日 50 回）をご利用いただけます。別端末でも使う場合は、料金プランページで引き継ぎコード（RTCH-…）を発行して控えてください。"
              : status === "checking"
                ? "Stripe からの確認通知を反映しています。数秒お待ちください。"
                : "Stripe からの確認通知が届き次第、自動で Plus が有効になります。反映に時間がかかる場合は、お問い合わせ窓口までご連絡ください。"}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate("/pricing")}
              className="inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              引き継ぎコードを発行する
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/")}
              className="inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              チャットを始める
            </button>
          </div>
        </section>

        <AppFooter currentRoute="/pricing/success" onNavigate={onNavigate} />
      </div>
    </main>
  );
}
