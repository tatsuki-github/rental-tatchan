import {
  AUTOMATION_CATEGORIES,
  type AutomationCategoryId,
} from "../../shared/automation-categories.ts";
import type { ShiftRole, ShiftRoleId } from "../../shared/shifts.ts";
import { ArrowRightIcon, CompassIcon } from "./Icons.tsx";

interface CrossShiftSuggestionProps {
  readonly currentRoleId: ShiftRoleId;
  readonly currentCategoryId?: AutomationCategoryId | null;
  readonly roles: readonly ShiftRole[];
  readonly onSelectRole?: (roleId: ShiftRoleId, title: string) => void;
  readonly onSelectCategory?: (categoryId: AutomationCategoryId) => void;
}

export function CrossShiftSuggestion({
  currentCategoryId = null,
  onSelectCategory,
}: CrossShiftSuggestionProps) {
  if (!onSelectCategory) {
    return null;
  }

  const candidates = AUTOMATION_CATEGORIES.filter(
    (category) => category.id !== currentCategoryId,
  );

  if (candidates.length === 0) {
    return null;
  }

  return (
    <aside
      aria-label="ほかのカテゴリも試す"
      className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5 print:hidden"
    >
      <span className="text-xs font-semibold text-slate-600">
        別のカテゴリも試す:
      </span>
      <div className="flex flex-wrap gap-1.5">
        {candidates.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelectCategory(category.id)}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
          >
            <CompassIcon className="h-3.5 w-3.5 shrink-0 text-indigo-700" />
            <span>{category.title}</span>
            <ArrowRightIcon className="h-3 w-3 shrink-0 text-slate-400" />
          </button>
        ))}
      </div>
    </aside>
  );
}
