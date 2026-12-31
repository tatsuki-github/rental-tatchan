import {
  AUTOMATION_CATEGORIES,
  type AutomationCategoryId,
  type AutomationCategoryMeta,
} from "../../shared/automation-categories.ts";
import type { ShiftRole, ShiftRoleId } from "../../shared/shifts.ts";
import { ArrowRightIcon, CompassIcon } from "./Icons.tsx";
import { TatchanAvatar } from "./TatchanAvatar.tsx";

interface WelcomeShiftGridProps {
  readonly roles?: readonly ShiftRole[];
  readonly onSelectRole?: (roleId: ShiftRoleId, title: string) => void;
  readonly onSelectCategory?: (categoryId: AutomationCategoryId) => void;
  readonly onPreviewSample?: () => void;
}

const ACCENT_STYLES: Readonly<
  Record<
    AutomationCategoryMeta["accent"],
    {
      readonly topBar: string;
      readonly hoverBorder: string;
      readonly focusOutline: string;
      readonly iconBg: string;
      readonly iconText: string;
      readonly dotBg: string;
      readonly ctaText: string;
    }
  >
> = {
  indigo: {
    topBar: "border-t-indigo-600",
    hoverBorder: "hover:border-indigo-300",
    focusOutline: "has-[button:focus-visible]:outline-indigo-700",
    iconBg: "bg-indigo-50",
    iconText: "text-indigo-700",
    dotBg: "bg-indigo-600",
    ctaText: "text-indigo-800",
  },
  emerald: {
    topBar: "border-t-emerald-600",
    hoverBorder: "hover:border-emerald-300",
    focusOutline: "has-[button:focus-visible]:outline-emerald-700",
    iconBg: "bg-emerald-50",
    iconText: "text-emerald-700",
    dotBg: "bg-emerald-600",
    ctaText: "text-emerald-800",
  },
  sky: {
    topBar: "border-t-sky-600",
    hoverBorder: "hover:border-sky-300",
    focusOutline: "has-[button:focus-visible]:outline-sky-700",
    iconBg: "bg-sky-50",
    iconText: "text-sky-700",
    dotBg: "bg-sky-600",
    ctaText: "text-sky-800",
  },
  amber: {
    topBar: "border-t-amber-500",
    hoverBorder: "hover:border-amber-300",
    focusOutline: "has-[button:focus-visible]:outline-amber-700",
    iconBg: "bg-amber-50",
    iconText: "text-amber-700",
    dotBg: "bg-amber-600",
    ctaText: "text-amber-900",
  },
};

export function WelcomeShiftGrid({
  onSelectCategory,
  onSelectRole,
  onPreviewSample,
}: WelcomeShiftGridProps) {
  const handleSelect = (category: AutomationCategoryMeta) => {
    if (onSelectCategory) {
      onSelectCategory(category.id);
    } else if (onSelectRole) {
      onSelectRole("automation-engineer", category.title);
    }
  };

  return (
    <section
      aria-label="仕組み化の4カテゴリ一覧"
      className="message-enter space-y-4 sm:space-y-5"
    >
      <div className="flex items-start gap-3.5 px-0.5 sm:items-center sm:gap-4">
        <TatchanAvatar roleId="automation-engineer" size="lg" />
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-indigo-800">
            作る前のモヤモヤを、使える設計メモに
          </p>
          <h2 className="heading-tight text-lg font-bold leading-snug text-slate-900 sm:text-xl">
            いま手元にほしいもの、どれですか。
          </h2>
          <p className="max-w-[65ch] text-sm leading-relaxed text-slate-600">
            4つから選ぶだけ。無料・登録不要・最短4問で、その場でコピーして使えます。
          </p>
          {onPreviewSample && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onPreviewSample()}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-900 transition-colors hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
              >
                <span>サンプルを1つ見る</span>
                <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 text-indigo-700" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5">
        {AUTOMATION_CATEGORIES.map((category) => {
          const style = ACCENT_STYLES[category.accent];

          return (
            <article
              key={category.id}
              className={`surface-card surface-card-hover group relative flex h-full flex-col rounded-2xl border border-slate-200/90 border-t-2 bg-white p-4 has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-2 motion-safe:active:scale-[0.99] ${style.topBar} ${style.hoverBorder} ${style.focusOutline}`}
            >
              <div className="flex w-full items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.iconBg} ${style.iconText}`}
                  >
                    <CompassIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-medium text-slate-600">
                      {category.department}
                    </span>
                    <h3 className="mt-0.5 break-words text-sm font-bold text-slate-900 sm:text-base">
                      <button
                        type="button"
                        onClick={() => handleSelect(category)}
                        className="min-h-6 text-left outline-none after:absolute after:inset-0 after:rounded-2xl"
                      >
                        {category.title}
                      </button>
                    </h3>
                  </div>
                </div>
              </div>

              <p className="mt-3 line-clamp-2 break-words text-xs leading-relaxed text-slate-600 sm:text-sm">
                {category.summary}
              </p>

              <ul className="mt-3 space-y-1 text-xs text-slate-700">
                {category.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${style.dotBg}`}
                    />
                    <span className="min-w-0 break-words leading-snug">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto flex w-full items-center justify-between gap-2 pt-3.5 text-xs font-semibold">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className={style.ctaText}>これを作る</span>
                  <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
                    {category.durationLabel}
                  </span>
                </div>
                <ArrowRightIcon
                  className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none ${style.iconText}`}
                />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
