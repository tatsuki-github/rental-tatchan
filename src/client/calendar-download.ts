import {
  buildRunningPlanIcs,
  buildRunningPlanIcsFilename,
} from "../shared/calendar-ics.ts";
import type { RunningCoachPlan } from "../shared/running-coach.ts";

const REVOKE_DELAY_MS = 1000;

export function downloadRunningPlanIcs(
  plan: RunningCoachPlan,
  now: Date = new Date(),
): boolean {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return false;
  }

  const icsText = buildRunningPlanIcs(plan, { now });
  const blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = buildRunningPlanIcsFilename(now);
  link.rel = "noopener";
  document.body.appendChild(link);
  try {
    link.click();
    return true;
  } finally {
    link.remove();
    window.setTimeout(() => {
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(objectUrl);
      }
    }, REVOKE_DELAY_MS);
  }
}
