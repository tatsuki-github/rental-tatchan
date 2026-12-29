import type { ShareChannel } from "../../shared/telemetry.ts";
import type { WhylyTutorResponse } from "../../shared/whyly-tutor.ts";
import { getShiftTheme } from "../shift-theme.ts";
import { DeliverableCardShell } from "./DeliverableCardShell.tsx";
import { ChevronDownIcon } from "./Icons.tsx";

interface TutorDeliverableCardProps {
  readonly response: WhylyTutorResponse;
  readonly isCopied?: boolean;
  readonly copyFailed?: boolean;
  readonly onCopy?: () => void;
  readonly onPrint?: () => void;
  readonly onRequestDirect?: () => void;
  readonly onTrackShare?: (channel: ShareChannel) => void;
  readonly onOpenPricing?: () => void;
  readonly isSample?: boolean;
}

export function TutorDeliverableCard({
  response,
  isCopied,
  copyFailed,
  onCopy,
  onPrint,
  onRequestDirect,
  onTrackShare,
  onOpenPricing,
  isSample = false,
}: TutorDeliverableCardProps) {
  const { plan } = response;
  const theme = getShiftTheme("whyly-tutor");

  return (
    <DeliverableCardShell
      roleId="whyly-tutor"
      title="家庭教師たっちゃんのステップ解説シート"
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
          {plan.corePrinciple}
        </p>
      }
    >
      <div className="rounded-xl bg-slate-50/90 p-3.5">
        <h3 className="text-xs font-bold text-slate-700">つまずきの正体</h3>
        <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
          {plan.rootCause}
        </p>
      </div>

      <ol className="space-y-0">
        {plan.steps.map((step, index) => {
          const isLast = index === plan.steps.length - 1;
          return (
            <li
              key={step.stepNumber}
              className="relative flex items-stretch gap-3"
            >
              <div className="flex shrink-0 flex-col items-center">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-700 text-xs font-bold tabular-nums text-white print:border print:border-sky-800 print:bg-white print:text-slate-900">
                  {step.stepNumber}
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
                <h3 className="break-words text-sm font-bold text-slate-900">
                  {step.heading}
                </h3>
                <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-700">
                  {step.body}
                </p>
                <p className="mt-2.5 break-words rounded-lg bg-sky-50 px-3 py-2 text-xs font-medium leading-relaxed text-sky-900">
                  問いかけ: {step.guidingQuestion}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <section className="rounded-xl bg-amber-50/70 p-3.5 sm:p-4">
        <h3 className="text-xs font-bold text-amber-900">
          納得チェック（確認ミニ問題）
        </h3>
        <p className="mt-1.5 break-words text-sm font-semibold leading-relaxed text-slate-900">
          {plan.miniQuiz.question}
        </p>
        <div className="mt-3 space-y-2">
          <details className="group rounded-xl bg-white shadow-xs">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 [&::-webkit-details-marker]:hidden">
              <span>ヒントを見る</span>
              <ChevronDownIcon className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <p className="break-words px-3.5 pb-3.5 text-sm leading-relaxed text-slate-700">
              {plan.miniQuiz.hint}
            </p>
          </details>
          <details className="group rounded-xl bg-white shadow-xs">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 [&::-webkit-details-marker]:hidden">
              <span>答えと解説を見る</span>
              <ChevronDownIcon className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <div className="px-3.5 pb-3.5">
              <p className="break-words text-sm font-bold text-slate-900">
                答え: {plan.miniQuiz.answer}
              </p>
              <p className="mt-1 break-words text-sm leading-relaxed text-slate-700">
                {plan.miniQuiz.explanation}
              </p>
            </div>
          </details>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        <div className="rounded-xl bg-emerald-50/70 p-3.5">
          <h3 className="text-xs font-bold text-emerald-900">
            たっちゃんからの一言
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
            {plan.tutorAdvice}
          </p>
        </div>
        <div className="rounded-xl bg-sky-50/70 p-3.5">
          <h3 className="text-xs font-bold text-sky-900">
            次の1問・復習のコツ
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
            {plan.nextStep}
          </p>
        </div>
      </div>
    </DeliverableCardShell>
  );
}
