import { useEffect, useState } from "react";
import { formatJpy } from "../../shared/billing.ts";
import {
  TIP_CHEER_TAG_LABELS,
  type TipStatusDto,
  isTipStatusDto,
  isValidStripeSessionId,
} from "../../shared/tipping.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import { CheckIcon } from "./Icons.tsx";

interface TipSuccessViewProps {
  readonly onNavigate: (route: AppRoute) => void;
}

export function TipSuccessView({ onNavigate }: TipSuccessViewProps) {
  const [result, setResult] = useState<TipStatusDto>({ status: "pending" });
  const [doneChecking, setDoneChecking] = useState(false);

  useEffect(() => {
    const sessionId =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("session_id")?.trim()
        : undefined;
    if (!isValidStripeSessionId(sessionId)) {
      setDoneChecking(true);
      return;
    }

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
          const res = await fetch(
            `/api/stripe/tip-status?session_id=${encodeURIComponent(sessionId)}`,
            {
              cache: "no-store",
              signal: activeController.signal,
            },
          );
          if (res.ok && !cancelled) {
            const raw = (await res.json()) as unknown;
            if (!cancelled && isTipStatusDto(raw)) {
              setResult(raw);
              if (raw.status === "completed") {
                setDoneChecking(true);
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
        setDoneChecking(true);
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
  }, []);

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-xl space-y-5">
        <section className="surface-card space-y-4 rounded-2xl border border-emerald-200 bg-white p-6">
          <div className="flex items-center gap-2.5 text-emerald-800">
            <CheckIcon className="h-6 w-6 shrink-0" />
            <h2 className="heading-tight text-lg font-bold text-slate-900">
              {result.status === "completed"
                ? "応援ありがとうございます"
                : "応援のお手続きを受け付けました"}
            </h2>
          </div>

          <p className="text-sm leading-relaxed text-slate-700">
            {result.status === "completed"
              ? `単発の応援チップ${result.amountJpy ? `（${formatJpy(result.amountJpy)}・税込）` : ""}を受け取りました。これからも無理なく続けられる仕組みをつくっていきます。`
              : doneChecking
                ? "決済の確認が終わり次第、処理が完了します。お支払いがうまく進んだかご不安な場合は、お問い合わせ窓口までご連絡ください。"
                : "決済の確認結果を反映しています。数秒お待ちください。"}
          </p>

          {result.status === "completed" &&
            result.cheerTag &&
            result.cheerTag !== "none" && (
              <p className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2 text-xs font-medium text-emerald-950">
                いただいたひとこと: 「{TIP_CHEER_TAG_LABELS[result.cheerTag]}」
              </p>
            )}

          <p className="text-xs text-slate-600">
            ※ 自動更新はありません。今回限りの決済です。
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate("/")}
              className="inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              チャットに戻る
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/pricing")}
              className="inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              料金プランを見る
            </button>
          </div>
        </section>

        <AppFooter currentRoute="/tip/success" onNavigate={onNavigate} />
      </div>
    </main>
  );
}
