import type { AutomationEngineerResponse } from "../../shared/automation-engineer.ts";
import type { ShareChannel } from "../../shared/telemetry.ts";
import { getShiftTheme } from "../shift-theme.ts";
import { DeliverableCardShell } from "./DeliverableCardShell.tsx";

interface AutomationDeliverableCardProps {
  readonly response: AutomationEngineerResponse;
  readonly isCopied?: boolean;
  readonly copyFailed?: boolean;
  readonly onCopy?: () => void;
  readonly onPrint?: () => void;
  readonly onRequestDirect?: () => void;
  readonly onTrackShare?: (channel: ShareChannel) => void;
  readonly onOpenPricing?: () => void;
  readonly isSample?: boolean;
}

export function AutomationDeliverableCard({
  response,
  isCopied,
  copyFailed,
  onCopy,
  onPrint,
  onRequestDirect,
  onTrackShare,
  onOpenPricing,
  isSample = false,
}: AutomationDeliverableCardProps) {
  const { blueprint } = response;
  const theme = getShiftTheme("automation-engineer");

  return (
    <DeliverableCardShell
      roleId="automation-engineer"
      title="仕組み化担当たっちゃんのシンプル設計メモ"
      mode={response.mode}
      isCopied={isCopied}
      copyFailed={copyFailed}
      onCopy={onCopy}
      onPrint={onPrint}
      onRequestDirect={onRequestDirect}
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
