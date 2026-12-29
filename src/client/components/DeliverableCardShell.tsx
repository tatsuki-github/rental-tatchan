import type { ReactNode } from "react";
import type { AppliedPrinciple } from "../../shared/knowledge-context.ts";
import type { CoachGenerationMode } from "../../shared/shift-common.ts";
import type { ShiftRoleId } from "../../shared/shifts.ts";
import { getShiftTheme } from "../shift-theme.ts";
import {
  CheckIcon,
  CompassIcon,
  CopyIcon,
  MailIcon,
  PrinterIcon,
  ShiftRoleIcon,
} from "./Icons.tsx";

const PRINCIPLE_KIND_LABELS: Readonly<
  Record<AppliedPrinciple["kind"], string>
> = {
  principle: "判断軸",
  experience: "実体験",
  constraint: "守る線",
};

interface DeliverableCardShellProps {
  readonly roleId: ShiftRoleId;
  readonly title: string;
  readonly mode: CoachGenerationMode;
  readonly headline: ReactNode;
  readonly spacious?: boolean;
  readonly isCopied?: boolean;
  readonly copyFailed?: boolean;
  readonly onCopy?: () => void;
  readonly onPrint?: () => void;
  readonly onRequestDirect?: () => void;
  readonly quotaExceeded?: boolean;
  readonly onOpenPricing?: () => void;
  readonly extraActions?: ReactNode;
  readonly appliedPrinciples?: readonly AppliedPrinciple[];
  readonly children: ReactNode;
}

export function DeliverableCardShell({
  roleId,
  title,
  mode,
  headline,
  spacious = false,
  isCopied = false,
  copyFailed = false,
  onCopy,
  onPrint,
  onRequestDirect,
  quotaExceeded = false,
  onOpenPricing,
  extraActions,
  appliedPrinciples,
  children,
}: DeliverableCardShellProps) {
  const theme = getShiftTheme(roleId);

  return (
    <article
      className={`deliverable-print-card surface-card w-full rounded-2xl border border-slate-200/80 border-t-2 ${theme.topBar} bg-white p-4 sm:rounded-tl-sm sm:p-5 ${
        spacious ? "space-y-4 sm:space-y-5" : "space-y-3.5 sm:space-y-4"
      }`}
    >
      <div className="hidden items-center justify-between border-b border-slate-200 pb-2 text-xs text-slate-600 print:flex">
        <span className="font-semibold text-slate-800">レンタルたっちゃん</span>
        <span>rental.tatchan.app</span>
      </div>

      <div className={`rounded-xl ${theme.softBg} p-3.5 sm:p-4`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white ${theme.iconText} shadow-xs`}
            >
              <ShiftRoleIcon roleId={roleId} className="h-4 w-4" />
            </span>
            <h2
              className={`heading-tight min-w-0 break-words text-sm font-bold ${theme.accentText}`}
            >
              {title}
            </h2>
            <span
              className={`max-w-full rounded-full border bg-white/90 px-2.5 py-0.5 text-xs font-medium ${theme.accentBadgeBorder} ${theme.accentBadgeText}`}
            >
              {mode === "ai"
                ? "AI生成（たっちゃん監修）"
                : "たっちゃん基準エンジン"}
            </span>
          </div>

          {(onCopy || onPrint || onRequestDirect || extraActions) && (
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 print:hidden">
              {onCopy && (
                <button
                  type="button"
                  onClick={onCopy}
                  aria-label={
                    isCopied ? `${title}をコピー済み` : `${title}をコピー`
                  }
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline} ${
                    isCopied
                      ? "border-emerald-300 text-emerald-800"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {isCopied ? (
                    <>
                      <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>コピー済み</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>コピー</span>
                    </>
                  )}
                </button>
              )}

              {onPrint && (
                <button
                  type="button"
                  onClick={onPrint}
                  aria-label={`${title}を印刷・PDF保存`}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline}`}
                >
                  <PrinterIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>印刷 / PDF</span>
                </button>
              )}

              {onRequestDirect && (
                <button
                  type="button"
                  onClick={onRequestDirect}
                  aria-label={`${title}の内容で本人に直接依頼する`}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline}`}
                >
                  <MailIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>本人に依頼</span>
                </button>
              )}

              {extraActions}
            </div>
          )}
        </div>

        {copyFailed && (
          <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
            クリップボードへのコピーに失敗しました。
          </p>
        )}

        <div className="mt-2.5 break-words">{headline}</div>
      </div>

      {quotaExceeded && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950 print:hidden">
          <span>
            本日の AI
            生成枠に達したため、たっちゃん基準エンジン（無料）で作成しました。
          </span>
          {onOpenPricing && (
            <button
              type="button"
              onClick={onOpenPricing}
              className="min-h-9 shrink-0 rounded-full border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-950 hover:bg-amber-100"
            >
              料金プランを見る
            </button>
          )}
        </div>
      )}

      {children}

      {appliedPrinciples && appliedPrinciples.length > 0 && (
        <aside
          aria-label="たっちゃんの判断基準"
          className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 sm:p-3.5"
        >
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <CompassIcon className={`h-3.5 w-3.5 shrink-0 ${theme.iconText}`} />
            <span>
              {mode === "ai"
                ? "今回効かせたたっちゃんの判断基準"
                : "このシフトの基準にした判断軸"}
            </span>
          </p>
          <ul className="mt-2 space-y-1.5">
            {appliedPrinciples.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
              >
                <span className="mt-0.5 shrink-0 whitespace-nowrap rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 print:border-slate-600 print:bg-white print:text-slate-900">
                  {PRINCIPLE_KIND_LABELS[item.kind]}
                </span>
                <span className="min-w-0 break-words">{item.content}</span>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </article>
  );
}
