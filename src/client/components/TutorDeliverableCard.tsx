import type { WhylyTutorResponse } from "../../shared/whyly-tutor.ts";

interface TutorDeliverableCardProps {
  readonly response: WhylyTutorResponse;
}

export function TutorDeliverableCard({ response }: TutorDeliverableCardProps) {
  const { plan } = response;

  return (
    <article className="w-full space-y-3.5 rounded-2xl border border-sky-200 bg-white p-3.5 shadow-xs sm:space-y-4 sm:rounded-tl-sm sm:p-5">
      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 sm:p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 break-words text-sm font-bold text-sky-900">
            家庭教師たっちゃんのステップ解説シート
          </h2>
          <span className="shrink-0 whitespace-nowrap rounded-full border border-sky-300 bg-white px-2.5 py-0.5 text-xs font-medium text-sky-900">
            {response.mode === "ai"
              ? "AI生成（たっちゃん監修）"
              : "たっちゃん基準エンジン"}
          </span>
        </div>
        <p className="mt-2 break-words text-base font-bold text-stone-900">
          {plan.corePrinciple}
        </p>
      </div>

      <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3 sm:p-3.5">
        <h3 className="text-xs font-bold text-stone-700">つまずきの正体</h3>
        <p className="mt-1.5 break-words text-sm leading-relaxed text-stone-800">
          {plan.rootCause}
        </p>
      </div>

      <ol className="space-y-2.5 sm:space-y-3">
        {plan.steps.map((step) => (
          <li
            key={step.stepNumber}
            className="rounded-xl border border-stone-200 bg-white p-3 sm:p-3.5"
          >
            <div className="flex items-start gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-700 text-xs font-bold text-white">
                {step.stepNumber}
              </span>
              <h3 className="min-w-0 break-words text-sm font-bold text-stone-900">
                {step.heading}
              </h3>
            </div>
            <p className="mt-2 break-words text-sm leading-relaxed text-stone-700">
              {step.body}
            </p>
            <p className="mt-2 break-words rounded-lg bg-sky-50 px-3 py-2 text-xs font-medium leading-relaxed text-sky-900">
              問いかけ: {step.guidingQuestion}
            </p>
          </li>
        ))}
      </ol>

      <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:p-3.5">
        <h3 className="text-xs font-bold text-amber-900">
          納得チェック（確認ミニ問題）
        </h3>
        <p className="mt-1.5 break-words text-sm font-semibold leading-relaxed text-stone-900">
          {plan.miniQuiz.question}
        </p>
        <div className="mt-3 space-y-2">
          <details className="group rounded-lg border border-amber-200 bg-white">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-amber-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 [&::-webkit-details-marker]:hidden">
              <span>ヒントを見る</span>
              <span
                aria-hidden="true"
                className="shrink-0 transition-transform group-open:rotate-180"
              >
                ▾
              </span>
            </summary>
            <p className="break-words px-3 pb-3 text-sm leading-relaxed text-stone-700">
              {plan.miniQuiz.hint}
            </p>
          </details>
          <details className="group rounded-lg border border-emerald-200 bg-white">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 [&::-webkit-details-marker]:hidden">
              <span>答えと解説を見る</span>
              <span
                aria-hidden="true"
                className="shrink-0 transition-transform group-open:rotate-180"
              >
                ▾
              </span>
            </summary>
            <div className="px-3 pb-3">
              <p className="break-words text-sm font-bold text-stone-900">
                答え: {plan.miniQuiz.answer}
              </p>
              <p className="mt-1 break-words text-sm leading-relaxed text-stone-700">
                {plan.miniQuiz.explanation}
              </p>
            </div>
          </details>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 sm:p-3.5">
          <h3 className="text-xs font-bold text-emerald-900">
            たっちゃんからの一言
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-stone-800">
            {plan.tutorAdvice}
          </p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 sm:p-3.5">
          <h3 className="text-xs font-bold text-sky-900">
            次の1問・復習のコツ
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-stone-800">
            {plan.nextStep}
          </p>
        </div>
      </div>
    </article>
  );
}
