import type {
  RunningCoachResponse,
  WorkoutIntensity,
} from "../../shared/running-coach.ts";
import type { ShareChannel } from "../../shared/telemetry.ts";
import { DeliverableCardShell } from "./DeliverableCardShell.tsx";
import { CalendarIcon } from "./Icons.tsx";

const INTENSITY_STYLES: Readonly<
  Record<
    WorkoutIntensity,
    {
      readonly label: string;
      readonly badgeClass: string;
      readonly dayBgClass: string;
      readonly barClass: string;
    }
  >
> = {
  rest: {
    label: "休養",
    badgeClass: "bg-slate-200/80 text-slate-700",
    dayBgClass: "bg-slate-500",
    barClass: "bg-slate-300 h-1.5",
  },
  easy: {
    label: "ジョグ",
    badgeClass: "bg-emerald-100/80 text-emerald-800",
    dayBgClass: "bg-emerald-700",
    barClass: "bg-emerald-500 h-2.5",
  },
  steady: {
    label: "やや速め",
    badgeClass: "bg-sky-100/80 text-sky-900",
    dayBgClass: "bg-sky-700",
    barClass: "bg-sky-500 h-3.5",
  },
  quality: {
    label: "しっかり練習",
    badgeClass: "bg-amber-100/90 text-amber-900",
    dayBgClass: "bg-amber-700",
    barClass: "bg-amber-500 h-4.5",
  },
};

interface PlanDeliverableCardProps {
  readonly response: RunningCoachResponse;
  readonly isCopied?: boolean;
  readonly copyFailed?: boolean;
  readonly onCopy?: () => void;
  readonly onPrint?: () => void;
  readonly onExportCalendar?: () => void;
  readonly onRequestDirect?: () => void;
  readonly onTrackShare?: (channel: ShareChannel) => void;
  readonly onOpenPricing?: () => void;
  readonly isSample?: boolean;
}

export function PlanDeliverableCard({
  response,
  isCopied,
  copyFailed,
  onCopy,
  onPrint,
  onExportCalendar,
  onRequestDirect,
  onTrackShare,
  onOpenPricing,
  isSample = false,
}: PlanDeliverableCardProps) {
  return (
    <DeliverableCardShell
      roleId="running-coach"
      title="たっちゃんからの週間メニュー納品書"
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
      extraActions={
        onExportCalendar ? (
          <button
            type="button"
            onClick={onExportCalendar}
            aria-label="たっちゃんからの週間メニュー納品書をカレンダーに追加"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 motion-safe:active:scale-[0.98] motion-reduce:transition-none"
          >
            <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
            <span>カレンダーに追加</span>
          </button>
        ) : undefined
      }
      headline={
        <p className="heading-tight text-base font-bold text-slate-900">
          {response.plan.weeklyTheme}
        </p>
      }
    >
      <div
        aria-hidden="true"
        className="flex items-end gap-1.5 rounded-xl bg-slate-50 px-3 py-2.5"
      >
        {response.plan.weeklyMenu.map((item) => {
          const style = INTENSITY_STYLES[item.intensity];
          return (
            <div
              key={`bar-${item.day}`}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
            >
              <div className="flex h-5 w-full items-end">
                <div
                  className={`w-full rounded-full print:border print:border-slate-600 ${style.barClass}`}
                />
              </div>
              <span className="truncate text-[11px] font-semibold text-slate-600">
                {item.day}
              </span>
            </div>
          );
        })}
      </div>

      {response.plan.paceGuide && (
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5">
          <p className="break-words text-xs font-medium leading-relaxed text-emerald-950">
            {response.plan.paceGuide}
          </p>
        </div>
      )}

      {response.plan.priorityRule && (
        <div className="rounded-xl border border-sky-200/70 bg-sky-50/60 px-3.5 py-2.5">
          <p className="break-words text-xs font-medium leading-relaxed text-sky-950">
            {response.plan.priorityRule}
          </p>
        </div>
      )}

      <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        {response.plan.weeklyMenu.map((item) => {
          const style = INTENSITY_STYLES[item.intensity];
          return (
            <li
              key={item.day}
              className="flex h-full flex-col rounded-xl bg-slate-50/90 p-3.5 last:odd:sm:col-span-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white print:border print:border-slate-700 print:bg-white print:text-slate-900 ${style.dayBgClass}`}
                  >
                    {item.day}
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badgeClass}`}
                  >
                    {style.label}
                  </span>
                </div>
                <span className="min-w-0 break-words text-xs font-medium tabular-nums text-slate-600">
                  {item.durationHint}
                </span>
              </div>
              <h3 className="mt-2.5 break-words text-sm font-bold text-slate-900">
                {item.title}
              </h3>
              <p className="mt-1 break-words text-xs leading-relaxed text-slate-700">
                {item.detail}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        <div className="rounded-xl bg-emerald-50/70 p-3.5">
          <h3 className="text-xs font-bold text-emerald-900">
            たっちゃんからの一言アドバイス
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
            {response.plan.coachAdvice}
          </p>
        </div>
        <div className="rounded-xl bg-amber-50/80 p-3.5">
          <h3 className="text-xs font-bold text-amber-900">
            ケガ・疲労を防ぐ注意点
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
            {response.plan.caution}
          </p>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-600">
        ※
        医療の診断ではありません。痛みがある場合は休養・受診を優先してください。
      </p>
    </DeliverableCardShell>
  );
}
