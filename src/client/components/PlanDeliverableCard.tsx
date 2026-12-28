import type {
  RunningCoachResponse,
  WorkoutIntensity,
} from "../../shared/running-coach.ts";

const INTENSITY_STYLES: Readonly<
  Record<
    WorkoutIntensity,
    { readonly label: string; readonly badgeClass: string }
  >
> = {
  rest: {
    label: "休養",
    badgeClass: "border-stone-200 bg-stone-100 text-stone-700",
  },
  easy: {
    label: "ジョグ",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  steady: {
    label: "ビルドアップ",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
  },
  quality: {
    label: "ポイント",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
  },
};

interface PlanDeliverableCardProps {
  readonly response: RunningCoachResponse;
}

export function PlanDeliverableCard({ response }: PlanDeliverableCardProps) {
  return (
    <article className="w-full space-y-3.5 rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-xs sm:space-y-4 sm:rounded-tl-sm sm:p-5">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 sm:p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 break-words text-sm font-bold text-emerald-900">
            たっちゃんからの週間メニュー納品書
          </h2>
          <span className="shrink-0 whitespace-nowrap rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            {response.mode === "ai"
              ? "AI生成（たっちゃん監修）"
              : "たっちゃん基準エンジン"}
          </span>
        </div>
        <p className="mt-2 break-words text-base font-bold text-stone-900">
          {response.plan.weeklyTheme}
        </p>
      </div>

      <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        {response.plan.weeklyMenu.map((item) => {
          const style = INTENSITY_STYLES[item.intensity];
          return (
            <li
              key={item.day}
              className="flex h-full flex-col rounded-xl border border-stone-200 bg-stone-50/70 p-3 last:odd:sm:col-span-2 sm:p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-900 text-xs font-bold text-white">
                    {item.day}
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${style.badgeClass}`}
                  >
                    {style.label}
                  </span>
                </div>
                <span className="min-w-0 break-words text-xs font-medium text-stone-600">
                  {item.durationHint}
                </span>
              </div>
              <h3 className="mt-2.5 break-words text-sm font-bold text-stone-900">
                {item.title}
              </h3>
              <p className="mt-1 break-words text-xs leading-relaxed text-stone-700">
                {item.detail}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 sm:p-3.5">
          <h3 className="text-xs font-bold text-emerald-900">
            たっちゃんからの一言アドバイス
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-stone-800">
            {response.plan.coachAdvice}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:p-3.5">
          <h3 className="text-xs font-bold text-amber-900">
            ケガ・疲労を防ぐ注意点
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-stone-800">
            {response.plan.caution}
          </p>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-stone-600">
        ※ 医療診断ではありません。痛みがある場合は休養・受診を優先してください。
      </p>
    </article>
  );
}
