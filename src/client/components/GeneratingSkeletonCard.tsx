import { useEffect, useState } from "react";
import { getGeneratingStatusPhases } from "../../shared/shift-chat.ts";
import type { ShiftRoleId } from "../../shared/shifts.ts";
import { getShiftTheme } from "../shift-theme.ts";

interface GeneratingSkeletonCardProps {
  readonly roleId: ShiftRoleId | null;
}

const PHASE_TWO_DELAY_MS = 1800;
const PHASE_THREE_DELAY_MS = 4500;

export function GeneratingSkeletonCard({
  roleId,
}: GeneratingSkeletonCardProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const phases = getGeneratingStatusPhases(roleId);
  const theme = getShiftTheme(roleId);
  const currentText = phases[phaseIndex] ?? phases[0] ?? "";

  useEffect(() => {
    const timer1 = window.setTimeout(
      () => setPhaseIndex(1),
      PHASE_TWO_DELAY_MS,
    );
    const timer2 = window.setTimeout(
      () => setPhaseIndex(2),
      PHASE_THREE_DELAY_MS,
    );
    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
    };
  }, []);

  return (
    <div
      className={`surface-card w-full space-y-3.5 rounded-2xl border border-slate-200/80 border-t-2 ${theme.topBar} bg-white p-4 sm:rounded-tl-sm sm:p-5`}
    >
      <div className="flex items-center gap-2.5">
        <span
          className="inline-flex shrink-0 items-center gap-1"
          aria-hidden="true"
        >
          <span
            className={`h-2 w-2 rounded-full ${theme.avatarBg} motion-safe:animate-pulse`}
          />
          <span
            className={`h-2 w-2 rounded-full ${theme.avatarBg} motion-safe:animate-pulse [animation-delay:150ms]`}
          />
          <span
            className={`h-2 w-2 rounded-full ${theme.avatarBg} motion-safe:animate-pulse [animation-delay:300ms]`}
          />
        </span>
        <span className="min-w-0 break-words text-sm font-medium text-slate-700">
          {currentText}
        </span>
      </div>

      <div aria-hidden="true" className="space-y-3">
        <div className={`rounded-xl ${theme.softBg} p-3.5`}>
          <div className="skeleton-bar h-3 w-1/3 rounded-full" />
          <div className="skeleton-bar mt-2.5 h-4 w-3/4 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="skeleton-bar h-3 w-2/5 rounded-full" />
            <div className="skeleton-bar mt-2 h-3 w-full rounded-full" />
            <div className="skeleton-bar mt-1.5 h-3 w-4/5 rounded-full" />
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="skeleton-bar h-3 w-2/5 rounded-full" />
            <div className="skeleton-bar mt-2 h-3 w-full rounded-full" />
            <div className="skeleton-bar mt-1.5 h-3 w-3/4 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
