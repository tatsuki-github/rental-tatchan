import { useEffect, useRef, useState } from "react";
import {
  AUTOMATION_CATEGORY_LABELS,
  type AutomationCategoryId,
} from "../../shared/automation-categories.ts";
import type { AutomationEngineerResponse } from "../../shared/automation-engineer.ts";
import type { ShareChannel } from "../../shared/telemetry.ts";
import { getShiftTheme } from "../shift-theme.ts";
import { DeliverableCardShell } from "./DeliverableCardShell.tsx";
import { CheckIcon, CopyIcon } from "./Icons.tsx";

interface AutomationDeliverableCardProps {
  readonly response: AutomationEngineerResponse;
  readonly categoryId?: AutomationCategoryId | null;
  readonly isCopied?: boolean;
  readonly copyFailed?: boolean;
  readonly onCopy?: () => void;
  readonly onPrint?: () => void;
  readonly onTrackShare?: (channel: ShareChannel) => void;
  readonly onOpenPricing?: () => void;
  readonly isSample?: boolean;
}

export function AutomationDeliverableCard({
  response,
  categoryId = null,
  isCopied,
  copyFailed,
  onCopy,
  onPrint,
  onTrackShare,
  onOpenPricing,
  isSample = false,
}: AutomationDeliverableCardProps) {
  const { blueprint } = response;
  const theme = getShiftTheme("automation-engineer");
  const [promptCopyState, setPromptCopyState] = useState<
    "idle" | "copied" | "failed"
  >("idle");
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyStarterPrompt = async () => {
    if (!blueprint.starterPrompt) {
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("clipboard_unavailable");
      }
      await navigator.clipboard.writeText(blueprint.starterPrompt);
      setPromptCopyState("copied");
    } catch {
      setPromptCopyState("failed");
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setPromptCopyState("idle");
      copyTimerRef.current = null;
    }, 2000);
  };

  return (
    <DeliverableCardShell
      roleId="automation-engineer"
      categoryId={categoryId}
      title={
        categoryId
          ? `仕組み化メモ｜${AUTOMATION_CATEGORY_LABELS[categoryId]}`
          : "仕組み化担当たっちゃんのシンプル設計メモ"
      }
      mode={response.mode}
      isCopied={isCopied}
      copyFailed={copyFailed}
      onCopy={onCopy}
      onPrint={onPrint}
      onTrackShare={onTrackShare}
      isSample={isSample}
      quotaExceeded={response.quotaExceeded}
      aiUsage={response.aiUsage}
      onOpenPricing={onOpenPricing}
      appliedPrinciples={response.appliedPrinciples}
      headline={
        <p className="heading-tight text-base font-bold text-slate-900">
          {blueprint.headline}
        </p>
      }
    >
      <section>
        <h3 className="text-xs font-bold text-slate-700">
          おすすめのシンプルな道具
        </h3>
        <ul className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
          {blueprint.recommendedStack.map((item) => (
            <li
              key={item.tool}
              className="flex h-full flex-col rounded-xl bg-slate-50/90 p-3.5 last:odd:sm:col-span-2"
            >
              <h4 className="break-words text-sm font-bold text-indigo-900">
                {item.tool}
              </h4>
              <p className="mt-1 break-words text-xs leading-relaxed text-slate-700">
                {item.role}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-xs font-bold text-slate-700">3ステップの進め方</h3>
        <ol className="mt-2 space-y-0">
          {blueprint.roadmap.map((step, index) => {
            const isLast = index === blueprint.roadmap.length - 1;
            return (
              <li
                key={step.phase}
                className="relative flex items-stretch gap-3"
              >
                <div className="flex shrink-0 flex-col items-center">
                  <span className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-indigo-700 px-2 text-xs font-bold text-white print:border print:border-indigo-800 print:bg-white print:text-slate-900">
                    {index + 1}
                  </span>
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`my-1 w-0.5 flex-1 rounded-full ${theme.connectorLine}`}
                    />
                  )}
                </div>
                <div
                  className={`min-w-0 flex-1 rounded-xl bg-slate-50/70 p-3.5 ${
                    isLast ? "" : "mb-3"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-900">
                        {step.phase}
                      </span>
                      <h4 className="min-w-0 break-words text-sm font-bold text-slate-900">
                        {step.title}
                      </h4>
                    </div>
                    <span className="min-w-0 break-words rounded-full bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-600 shadow-xs">
                      {step.estimate}
                    </span>
                  </div>
                  <p className="mt-2 break-words text-xs leading-relaxed text-slate-700">
                    {step.action}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="rounded-xl bg-emerald-50/80 p-3.5">
        <h3 className="text-xs font-bold text-emerald-900">
          今日15分で試せる最初の一歩
        </h3>
        <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
          {blueprint.firstStep}
        </p>
      </div>

      {blueprint.keepManual && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3.5">
          <h3 className="text-xs font-bold text-slate-800">
            今回は自動化しない・手で残す所
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-700">
            {blueprint.keepManual}
          </p>
        </div>
      )}

      {blueprint.starterPrompt && (
        <section className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-indigo-900">
              そのまま試せる依頼メモ（コピペ用）
            </h3>
            <button
              type="button"
              onClick={handleCopyStarterPrompt}
              aria-label="依頼メモをコピー"
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-900 transition-colors hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 print:hidden"
            >
              {promptCopyState === "copied" ? (
                <>
                  <CheckIcon className="h-3.5 w-3.5" />
                  コピーしました
                </>
              ) : (
                <>
                  <CopyIcon className="h-3.5 w-3.5" />
                  {promptCopyState === "failed"
                    ? "手動コピーしてください"
                    : "依頼メモをコピー"}
                </>
              )}
            </button>
          </div>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-white/90 p-3 font-sans text-xs leading-relaxed text-slate-800">
            {blueprint.starterPrompt}
          </pre>
        </section>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        <div className="rounded-xl bg-amber-50/80 p-3.5">
          <h3 className="text-xs font-bold text-amber-900">
            現場でつまずきやすい注意点
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
            {blueprint.pitfalls}
          </p>
        </div>
        <div className="rounded-xl bg-indigo-50/70 p-3.5">
          <h3 className="text-xs font-bold text-indigo-900">
            たっちゃんからの一言
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
            {blueprint.engineerAdvice}
          </p>
        </div>
      </div>
    </DeliverableCardShell>
  );
}
