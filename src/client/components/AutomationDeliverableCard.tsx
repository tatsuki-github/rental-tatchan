import type { AutomationEngineerResponse } from "../../shared/automation-engineer.ts";

interface AutomationDeliverableCardProps {
  readonly response: AutomationEngineerResponse;
}

export function AutomationDeliverableCard({
  response,
}: AutomationDeliverableCardProps) {
  const { blueprint } = response;

  return (
    <article className="w-full space-y-4 rounded-2xl rounded-tl-sm border border-indigo-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-indigo-900">
            仕組み化担当たっちゃんの最小構成設計メモ
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full border border-indigo-300 bg-white px-2.5 py-0.5 text-xs font-medium text-indigo-900">
            {response.mode === "ai"
              ? "AI生成（たっちゃん監修）"
              : "たっちゃん基準エンジン"}
          </span>
        </div>
        <h2 className="mt-2 text-base font-bold text-stone-900">
          {blueprint.headline}
        </h2>
      </div>

      <section>
        <h3 className="text-xs font-bold text-stone-700">推奨最小構成</h3>
        <ul className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {blueprint.recommendedStack.map((item) => (
            <li
              key={item.tool}
              className="flex h-full flex-col rounded-xl border border-stone-200 bg-stone-50/70 p-3"
            >
              <p className="text-sm font-bold text-indigo-900">{item.tool}</p>
              <p className="mt-1 text-xs leading-relaxed text-stone-700">
                {item.role}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-xs font-bold text-stone-700">
          3ステップ導入ロードマップ
        </h3>
        <ol className="mt-2 space-y-2.5">
          {blueprint.roadmap.map((step) => (
            <li
              key={step.phase}
              className="rounded-xl border border-stone-200 bg-white p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-indigo-700 px-2.5 py-0.5 text-xs font-bold text-white">
                    {step.phase}
                  </span>
                  <h4 className="min-w-0 text-sm font-bold text-stone-900">
                    {step.title}
                  </h4>
                </div>
                <span className="min-w-0 text-right text-xs font-medium text-stone-500">
                  {step.estimate}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-700">
                {step.action}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
        <h3 className="text-xs font-bold text-emerald-900">
          今日15分で試せる最初の一歩
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-stone-800">
          {blueprint.firstStep}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
          <h3 className="text-xs font-bold text-amber-900">
            現場でつまずきやすい注意点
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-800">
            {blueprint.pitfalls}
          </p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
          <h3 className="text-xs font-bold text-indigo-900">
            たっちゃんからの一言
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-800">
            {blueprint.engineerAdvice}
          </p>
        </div>
      </div>
    </article>
  );
}
