import { useState } from "react";
import {
  LEGAL_META,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
  TOKUSHOHO_ITEMS,
} from "../../shared/legal.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import { ArrowLeftIcon, CheckIcon, CopyIcon, MailIcon } from "./Icons.tsx";

export type LegalRoute = "/tokutei" | "/terms" | "/privacy" | "/contact";

interface LegalPageViewProps {
  readonly route: LegalRoute;
  readonly onNavigate: (route: AppRoute) => void;
}

export function LegalPageView({ route, onNavigate }: LegalPageViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(LEGAL_META.contactEmail);
      setCopied(true);
    } catch {
      // Clipboard unavailable in restricted contexts.
    }
  };

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-3xl space-y-5">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>チャットに戻る</span>
        </button>

        {route === "/tokutei" && (
          <section className="surface-card rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="heading-tight text-lg font-bold text-slate-900 sm:text-xl">
              特定商取引法に基づく表記
            </h2>
            <dl className="mt-4 divide-y divide-slate-100 text-xs sm:text-sm">
              {TOKUSHOHO_ITEMS.map((item) => (
                <div
                  key={item.label}
                  className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4"
                >
                  <dt className="font-semibold text-slate-700">{item.label}</dt>
                  <dd className="leading-relaxed text-slate-800 sm:col-span-2">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {route === "/terms" && (
          <section className="surface-card space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div>
              <h2 className="heading-tight text-lg font-bold text-slate-900 sm:text-xl">
                利用規約
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                制定日: {LEGAL_META.establishedDate}
              </p>
            </div>
            {TERMS_SECTIONS.map((section) => (
              <div key={section.heading} className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {section.heading}
                </h3>
                {section.paragraphs.map((text) => (
                  <p
                    key={text}
                    className="text-xs leading-relaxed text-slate-700 sm:text-sm"
                  >
                    {text}
                  </p>
                ))}
              </div>
            ))}
          </section>
        )}

        {route === "/privacy" && (
          <section className="surface-card space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div>
              <h2 className="heading-tight text-lg font-bold text-slate-900 sm:text-xl">
                プライバシーポリシー
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                制定日: {LEGAL_META.establishedDate}
              </p>
            </div>
            {PRIVACY_SECTIONS.map((section) => (
              <div key={section.heading} className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {section.heading}
                </h3>
                {section.paragraphs.map((text) => (
                  <p
                    key={text}
                    className="text-xs leading-relaxed text-slate-700 sm:text-sm"
                  >
                    {text}
                  </p>
                ))}
              </div>
            ))}
          </section>
        )}

        {route === "/contact" && (
          <section className="surface-card space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div>
              <h2 className="heading-tight text-lg font-bold text-slate-900 sm:text-xl">
                お問い合わせ
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                ご依頼・ご質問・特定商取引法に基づく情報開示請求は、専用フォームまたはメール窓口までご連絡ください。
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-slate-700">
                <MailIcon className="h-4 w-4 shrink-0" />
                <span className="text-xs font-bold">
                  専用お問い合わせメールアドレス
                </span>
              </div>
              <p className="break-all font-mono text-sm font-bold text-slate-900">
                {LEGAL_META.contactEmail}
              </p>
              <p className="text-xs text-slate-600">
                {LEGAL_META.supportHours}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={`mailto:${LEGAL_META.contactEmail}?subject=${encodeURIComponent("【レンタルたっちゃん】お問い合わせ")}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <MailIcon className="h-3.5 w-3.5" />
                  <span>メールアプリを開く</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyEmail();
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {copied ? (
                    <CheckIcon className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? "コピー済み" : "アドレスをコピー"}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-xs leading-relaxed text-slate-800 sm:text-sm">
                シフト選択内容を引き継いで送りたい場合は、直接依頼フォームが便利です。
              </p>
              <button
                type="button"
                onClick={() => onNavigate("/request")}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                本人に直接依頼する
              </button>
            </div>
          </section>
        )}

        <AppFooter currentRoute={route} onNavigate={onNavigate} />
      </div>
    </main>
  );
}
