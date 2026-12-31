import {
  LEGAL_META,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
  TOKUSHOHO_ITEMS,
} from "../../shared/legal.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import { ArrowLeftIcon } from "./Icons.tsx";

export type LegalRoute = "/tokutei" | "/terms" | "/privacy";

interface LegalPageViewProps {
  readonly route: LegalRoute;
  readonly onNavigate: (route: AppRoute) => void;
}

export function LegalPageView({ route, onNavigate }: LegalPageViewProps) {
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

        <AppFooter currentRoute={route} onNavigate={onNavigate} />
      </div>
    </main>
  );
}
