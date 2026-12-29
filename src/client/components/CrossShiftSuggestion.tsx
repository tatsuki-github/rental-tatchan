import {
  type ShiftRole,
  type ShiftRoleId,
  findShiftRoleById,
} from "../../shared/shifts.ts";
import { getShiftTheme } from "../shift-theme.ts";
import { ArrowRightIcon, ShiftRoleIcon } from "./Icons.tsx";

const COMPLEMENTARY_SHIFTS: Readonly<
  Record<ShiftRoleId, readonly ShiftRoleId[]>
> = {
  "running-coach": ["life-counselor", "automation-engineer"],
  "whyly-tutor": ["running-coach", "automation-engineer"],
  "automation-engineer": ["whyly-tutor", "life-counselor"],
  "life-counselor": ["running-coach", "automation-engineer"],
};

interface CrossShiftSuggestionProps {
  readonly currentRoleId: ShiftRoleId;
  readonly roles: readonly ShiftRole[];
  readonly onSelectRole: (roleId: ShiftRoleId, title: string) => void;
}

export function CrossShiftSuggestion({
  currentRoleId,
  roles,
  onSelectRole,
}: CrossShiftSuggestionProps) {
  const candidates = (COMPLEMENTARY_SHIFTS[currentRoleId] ?? [])
    .map((id) => findShiftRoleById(roles, id))
    .filter(
      (role): role is ShiftRole =>
        role !== undefined && role.status === "available",
    );

  if (candidates.length === 0) {
    return null;
  }

  return (
    <aside
      aria-label="ほかのシフトも試す"
      className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5 print:hidden"
    >
      <span className="text-xs font-semibold text-slate-600">
        別の角度で相談する:
      </span>
      <div className="flex flex-wrap gap-1.5">
        {candidates.map((role) => {
          const theme = getShiftTheme(role.id);
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => onSelectRole(role.id, role.title)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.focusOutline}`}
            >
              <ShiftRoleIcon
                roleId={role.id}
                className={`h-3.5 w-3.5 shrink-0 ${theme.iconText}`}
              />
              <span>{role.title}</span>
              <ArrowRightIcon className="h-3 w-3 shrink-0 text-slate-400" />
            </button>
          );
        })}
      </div>
    </aside>
  );
}
