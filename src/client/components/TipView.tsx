import { useEffect, useState } from "react";
import { formatJpy } from "../../shared/billing.ts";
import type { ShiftRoleId } from "../../shared/shifts.ts";
import {
  TIP_AMOUNT_LABELS,
  TIP_AMOUNT_PRESETS_JPY,
  TIP_CHEER_TAG_CHOICES,
  type TipAmountJpy,
  type TipCheerTag,
  isTipConfigDto,
} from "../../shared/tipping.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import { ArrowLeftIcon, CheckIcon, CreditCardIcon } from "./Icons.tsx";

interface TipViewProps {
  readonly roleId?: ShiftRoleId | null;
  readonly onTrackCheckout?: (amountJpy: TipAmountJpy) => void;
  readonly onNavigate: (route: AppRoute) => void;
}

function isAllowedStripeCheckoutUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "https:" && parsed.hostname === "checkout.stripe.com"
    );
  } catch {
    return false;
  }
}

export function TipView({
  roleId = null,
  onTrackCheckout,
  onNavigate,
}: TipViewProps) {
  const [selectedAmount, setSelectedAmount] = useState<TipAmountJpy>(500);
  const [selectedTag, setSelectedTag] = useState<TipCheerTag>("none");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const loadConfig = async () => {
      try {
        const res = await fetch("/api/stripe/tip-config", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) {
          setConfigured(false);
          return;
        }
        const raw = (await res.json()) as unknown;
        setConfigured(isTipConfigDto(raw) ? raw.enabled : false);
      } catch {
        if (!controller.signal.aborted) {
          setConfigured(false);
        }
      }
    };
    void loadConfig();
    return () => controller.abort();
  }, []);

  const handleSubmit = async () => {
    setErrorMessage(null);
    setSubmitting(true);
    onTrackCheckout?.(selectedAmount);
    try {
      const res = await fetch("/api/stripe/tip-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountJpy: selectedAmount,
          cheerTag: selectedTag,
          roleId,
          returnPath: "/tip",
        }),
      });
      const raw = (await res.json().catch(() => null)) as {
        readonly url?: string;
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok) {
        setErrorMessage(
          raw?.error?.message ??
            "応援決済の準備に失敗しました。時間をおいてお試しください。",
        );
        return;
      }
      if (!raw?.url || !isAllowedStripeCheckoutUrl(raw.url)) {
        setErrorMessage(
          "決済画面のURLを確認できませんでした。時間をおいてお試しください。",
        );
        return;
      }
      window.location.assign(raw.url);
    } catch {
      setErrorMessage(
        "通信に失敗しました。ネットワーク環境を確認してお試しください。",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-2xl space-y-5">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>チャットに戻る</span>
        </button>

        <header className="space-y-2">
          <h2 className="heading-tight text-2xl font-bold text-slate-900">
            たっちゃんを少し応援する
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            無料で続けてもらえるよう、気が向いたときだけの単発チップ（投げ銭）です。自動更新や見返りの提供はありませんので、無理のない範囲でどうぞ。
          </p>
        </header>

        <section className="surface-card space-y-5 rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6">
          <fieldset className="relative space-y-2.5">
            <legend className="text-sm font-bold text-slate-900">
              応援する金額（税込・単発）
            </legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {TIP_AMOUNT_PRESETS_JPY.map((amount) => {
                const label = TIP_AMOUNT_LABELS[amount];
                const selected = selectedAmount === amount;
                return (
                  <button
                    key={amount}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedAmount(amount)}
                    className={`flex min-h-16 flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      selected
                        ? "border-emerald-600 bg-emerald-50 text-emerald-950 shadow-xs"
                        : "border-slate-200 bg-white text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/40"
                    }`}
                  >
                    <span className="text-base font-bold tabular-nums">
                      {label.title}
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-600">
                      {label.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="relative space-y-2.5">
            <legend className="text-sm font-bold text-slate-900">
              ひとこと区分（任意）
            </legend>
            <div className="flex flex-wrap gap-2">
              {TIP_CHEER_TAG_CHOICES.map((choice) => {
                const selected = selectedTag === choice.value;
                return (
                  <button
                    key={choice.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedTag(choice.value)}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      selected
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {selected && <CheckIcon className="h-3.5 w-3.5 shrink-0" />}
                    <span>{choice.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <ul className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
            <li>
              ・決済は Stripe の安全な画面で行われ、自動更新はされません。
            </li>
            <li>
              ・特別な機能や個別対応などの対価は伴いません（寄附金控除の対象外です）。
            </li>
            <li>
              ・性質上、決済後の返金は原則お受けできません（システム障害等を除く）。
            </li>
            <li>
              ・氏名・メールアドレス・カード情報は、このサービスのデータベースには保存しません。
            </li>
          </ul>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {errorMessage}
            </p>
          )}

          {configured === false ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
              応援チップ（投げ銭）は現在準備中です。無料チャットはそのままお使いいただけます。
            </p>
          ) : (
            <button
              type="button"
              disabled={submitting || configured === null}
              onClick={() => {
                void handleSubmit();
              }}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <CreditCardIcon className="h-4 w-4 shrink-0" />
              <span>
                {submitting
                  ? "決済画面を準備中..."
                  : `${formatJpy(selectedAmount)} で応援する（単発・自動更新なし）`}
              </span>
            </button>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white/90 p-4 text-xs leading-relaxed text-slate-600">
          <p>
            AI をもっと使いたい方は{" "}
            <button
              type="button"
              onClick={() => onNavigate("/pricing")}
              className="font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
            >
              月額 Plus プラン（¥480）
            </button>
            、たっちゃん本人への相談・ご依頼は{" "}
            <button
              type="button"
              onClick={() => onNavigate("/request")}
              className="font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
            >
              本人に直接依頼する
            </button>
            からどうぞ。
          </p>
        </section>

        <AppFooter currentRoute="/tip" onNavigate={onNavigate} />
      </div>
    </main>
  );
}
