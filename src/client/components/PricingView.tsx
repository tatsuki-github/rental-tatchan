import { useState } from "react";
import {
  FREE_PLAN,
  PLUS_PASS_PRICE_JPY,
  PLUS_PLAN,
  type SubscriptionSummaryDto,
  formatJpy,
} from "../../shared/billing.ts";
import {
  BILLING_FAQ_ITEMS,
  FINAL_CONFIRMATION_ITEMS,
} from "../../shared/legal.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  CreditCardIcon,
  MailIcon,
} from "./Icons.tsx";

interface PricingViewProps {
  readonly subscription: SubscriptionSummaryDto;
  readonly onRefreshSubscription: () => Promise<void>;
  readonly onTrackAction?: (
    event:
      | "checkout_clicked"
      | "portal_clicked"
      | "sync_code_issued"
      | "sync_code_restored",
  ) => void;
  readonly onNavigate: (route: AppRoute) => void;
}

function isAllowedStripeRedirectUrl(
  rawUrl: string,
  expectedHost: "checkout.stripe.com" | "billing.stripe.com",
): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && parsed.hostname === expectedHost;
  } catch {
    return false;
  }
}

export function PricingView({
  subscription,
  onRefreshSubscription,
  onTrackAction,
  onNavigate,
}: PricingViewProps) {
  const [submitting, setSubmitting] = useState<
    "checkout" | "pass" | "portal" | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const [restoreInput, setRestoreInput] = useState("");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const isPlus = subscription.planTier === "plus";
  const hasActionableStatus =
    subscription.status === "active" ||
    subscription.status === "trialing" ||
    subscription.status === "past_due" ||
    subscription.status === "unpaid" ||
    subscription.status === "paused";
  const needsPaymentAttention =
    subscription.status === "past_due" ||
    subscription.status === "unpaid" ||
    subscription.status === "paused";

  const handleCheckout = async (mode: "checkout" | "pass" = "checkout") => {
    setErrorMessage(null);
    setSubmitting(mode);
    onTrackAction?.("checkout_clicked");
    const endpoint =
      mode === "pass" ? "/api/stripe/pass-checkout" : "/api/stripe/checkout";
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnPath: "/pricing" }),
      });
      const data = (await res.json().catch(() => null)) as {
        readonly url?: string;
        readonly error?: { readonly message?: string };
      } | null;
      if (
        !res.ok ||
        !data?.url ||
        !isAllowedStripeRedirectUrl(data.url, "checkout.stripe.com")
      ) {
        setErrorMessage(
          data?.error?.message ??
            "決済画面を開けませんでした。時間をおいてお試しください。",
        );
        return;
      }
      window.location.assign(data.url);
    } catch {
      setErrorMessage("通信に失敗しました。時間をおいてお試しください。");
    } finally {
      setSubmitting(null);
    }
  };

  const handlePortal = async () => {
    setErrorMessage(null);
    setSubmitting("portal");
    onTrackAction?.("portal_clicked");
    try {
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnPath: "/pricing" }),
      });
      const data = (await res.json().catch(() => null)) as {
        readonly url?: string;
        readonly error?: { readonly message?: string };
      } | null;
      if (
        !res.ok ||
        !data?.url ||
        !isAllowedStripeRedirectUrl(data.url, "billing.stripe.com")
      ) {
        setErrorMessage(
          data?.error?.message ??
            "契約管理画面を開けませんでした。引き継ぎコードでの復元もお試しください。",
        );
        return;
      }
      window.location.assign(data.url);
    } catch {
      setErrorMessage("通信に失敗しました。時間をおいてお試しください。");
    } finally {
      setSubmitting(null);
    }
  };

  const handleIssueSyncCode = async () => {
    setSyncBusy(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/sync/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => null)) as {
        readonly syncCode?: string;
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok || !data?.syncCode) {
        setSyncMessage(
          data?.error?.message ?? "引き継ぎコードを発行できませんでした。",
        );
        return;
      }
      setIssuedCode(data.syncCode);
      setCodeCopied(false);
      onTrackAction?.("sync_code_issued");
    } catch {
      setSyncMessage("通信に失敗しました。");
    } finally {
      setSyncBusy(false);
    }
  };

  const handleRestoreSyncCode = async () => {
    setSyncBusy(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/sync/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncCode: restoreInput.trim() }),
      });
      const data = (await res.json().catch(() => null)) as {
        readonly restored?: boolean;
        readonly planTier?: string;
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok || !data?.restored) {
        setSyncMessage(
          data?.error?.message ?? "引き継ぎコードを確認できませんでした。",
        );
        return;
      }
      setSyncMessage(
        data.planTier === "plus"
          ? "Plus プランをこの端末に復元しました。"
          : "端末を連携しました（現在のプラン: 無料）。",
      );
      setRestoreInput("");
      onTrackAction?.("sync_code_restored");
      await onRefreshSubscription();
    } catch {
      setSyncMessage("通信に失敗しました。");
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (
      !issuedCode ||
      typeof navigator === "undefined" ||
      !navigator.clipboard
    ) {
      return;
    }
    try {
      await navigator.clipboard.writeText(issuedCode);
      setCodeCopied(true);
    } catch {
      setSyncMessage("コピーに失敗しました。手動で控えてください。");
    }
  };

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-4xl space-y-5">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>チャットに戻る</span>
        </button>

        <header className="space-y-2">
          <h2 className="heading-tight text-xl font-bold text-slate-900 sm:text-2xl">
            料金プラン
          </h2>
          <p className="max-w-[65ch] text-sm leading-relaxed text-slate-600">
            基本の選択式チャット・基本パターン作成・安心のための案内はずっと無料です。AI
            での個別作成をたくさん使いたいときだけ Plus を選べます。
          </p>
          {subscription.dailyAiUsed !== null && (
            <p className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium tabular-nums text-slate-700">
              本日の AI 作成回数: {subscription.dailyAiUsed} /{" "}
              {subscription.dailyAiLimit} 回（現在: {isPlus ? "Plus" : "無料"}）
            </p>
          )}
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="surface-card flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-bold text-slate-900">
              {FREE_PLAN.name}
            </h3>
            <p className="mt-1 text-xs text-slate-600">{FREE_PLAN.tagline}</p>
            <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900">
              {formatJpy(FREE_PLAN.priceJpy)}
              <span className="ml-2 text-xs font-medium text-slate-600">
                {FREE_PLAN.intervalLabel}
              </span>
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {FREE_PLAN.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface-card flex flex-col rounded-2xl border-2 border-emerald-600/80 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                {PLUS_PLAN.name}
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  needsPaymentAttention
                    ? "bg-amber-100 text-amber-950"
                    : "bg-emerald-50 text-emerald-900"
                }`}
              >
                {needsPaymentAttention
                  ? "要確認"
                  : isPlus
                    ? "利用中"
                    : "おすすめ"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">{PLUS_PLAN.tagline}</p>
            <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900">
              {formatJpy(PLUS_PLAN.priceJpy)}
              <span className="ml-2 text-xs font-medium text-slate-600">
                {PLUS_PLAN.intervalLabel}
              </span>
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {PLUS_PLAN.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 space-y-2.5">
              {hasActionableStatus ? (
                <>
                  {needsPaymentAttention && (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
                      お支払いの確認が必要です。カード情報の更新または解約手続きは下のボタンから行えます。
                    </p>
                  )}
                  {subscription.currentPeriodEnd && (
                    <p className="text-xs text-slate-600">
                      {subscription.cancelAtPeriodEnd
                        ? "解約予約済み（利用期限: "
                        : "次回更新目安: "}
                      {new Date(
                        subscription.currentPeriodEnd,
                      ).toLocaleDateString("ja-JP")}
                      {subscription.cancelAtPeriodEnd ? "）" : ""}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => {
                      void handlePortal();
                    }}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
                  >
                    <CreditCardIcon className="h-4 w-4" />
                    <span>
                      {submitting === "portal"
                        ? "移動中..."
                        : needsPaymentAttention
                          ? "お支払い方法を更新・契約管理"
                          : "プランを管理・解約する"}
                    </span>
                  </button>
                </>
              ) : subscription.configured ? (
                <>
                  {subscription.passExpiresAt && (
                    <p className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs leading-relaxed text-emerald-950">
                      30日パス利用中（期限:{" "}
                      {new Date(subscription.passExpiresAt).toLocaleDateString(
                        "ja-JP",
                      )}
                      ・自動更新なし）
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => {
                      void handleCheckout("checkout");
                    }}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    <CreditCardIcon className="h-4 w-4" />
                    <span>
                      {submitting === "checkout"
                        ? "決済画面を準備中..."
                        : `月額 ${formatJpy(PLUS_PLAN.priceJpy)} で申し込む（自動更新）`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => {
                      void handleCheckout("pass");
                    }}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-emerald-300 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    <span>
                      {submitting === "pass"
                        ? "決済画面を準備中..."
                        : `30日パス ${formatJpy(PLUS_PASS_PRICE_JPY)} を買う（自動更新なし）`}
                    </span>
                  </button>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    次の決済画面（Stripe）で内容確認・規約への同意チェックを行うとお手続きが完了します。
                  </p>
                </>
              ) : (
                <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
                  <p className="font-semibold">
                    オンライン決済（Plus）は現在準備中です。
                  </p>
                  <p>
                    まもなく開始予定です。無料プランは今すぐ使え、個別のご依頼は専用窓口から受付中です。
                  </p>
                </div>
              )}

              {errorMessage && (
                <p role="alert" className="text-xs font-medium text-rose-700">
                  {errorMessage}
                </p>
              )}
            </div>
          </section>
        </div>

        <section className="surface-card rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                AI ではなく、たっちゃん本人に直接依頼する
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 sm:text-sm">
                練習メニュー添削・家庭教師相談・業務自動化スポット設計などは、まずメールでお気軽にご相談ください（送信時点では課金されません）。
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("/request")}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-50 sm:text-sm"
            >
              <MailIcon className="h-4 w-4" />
              <span>直接依頼フォームへ</span>
            </button>
          </div>
        </section>

        <section className="surface-card rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">
            お申し込み前の最終確認事項（特定商取引法に基づく表記）
          </h3>
          <dl className="mt-3 divide-y divide-slate-100 text-xs sm:text-sm">
            {FINAL_CONFIRMATION_ITEMS.map((item) => (
              <div
                key={item.label}
                className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-3 sm:gap-4"
              >
                <dt className="font-semibold text-slate-700">{item.label}</dt>
                <dd className="text-slate-800 sm:col-span-2">{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="surface-card rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">
            別のスマホ・パソコンへのプラン引き継ぎ（ログイン不要）
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            メールアドレス不要で、専用の引き継ぎコードを使って別スマホや別ブラウザにプラン状態だけを引き継げます。
          </p>
          {subscription.syncConfigured ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={() => {
                    void handleIssueSyncCode();
                  }}
                  className="inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                >
                  引き継ぎコードを発行する
                </button>
                {issuedCode && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <code className="font-mono text-xs font-bold text-emerald-950">
                      {issuedCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyCode();
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 text-xs font-semibold text-emerald-900"
                    >
                      {codeCopied ? (
                        <CheckIcon className="h-3.5 w-3.5" />
                      ) : (
                        <CopyIcon className="h-3.5 w-3.5" />
                      )}
                      <span>{codeCopied ? "コピー済み" : "コピー"}</span>
                    </button>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={restoreInput}
                    onChange={(event) => setRestoreInput(event.target.value)}
                    placeholder="RTCH-XXXX-XXXX-XXXX-XXXX"
                    aria-label="引き継ぎコード"
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={syncBusy || restoreInput.trim().length === 0}
                    onClick={() => {
                      void handleRestoreSyncCode();
                    }}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    復元
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              ※ 引き継ぎコードは有料プランの受付開始後にご利用いただけます。
            </p>
          )}
          {syncMessage && (
            <p className="mt-2 text-xs font-medium text-emerald-900">
              {syncMessage}
            </p>
          )}
        </section>

        <section className="surface-card rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">よくある質問</h3>
          <div className="mt-3 space-y-2">
            {BILLING_FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
              >
                <summary className="min-h-9 cursor-pointer text-xs font-bold text-slate-900 sm:text-sm">
                  {item.q}
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        <AppFooter currentRoute="/pricing" onNavigate={onNavigate} />
      </div>
    </main>
  );
}
