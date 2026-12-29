import {
  type AutomationEngineerResponse,
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
  isAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import {
  type AppliedPrinciple,
  SHIFT_USER_MEMORY_POLICY,
  isAppliedPrincipleArray,
} from "../shared/knowledge-context.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  type RunningCoachResponse,
  isRunningCoachPlan,
} from "../shared/running-coach.ts";
import type { ChatDeliverable } from "../shared/shift-chat.ts";
import {
  isGenerationMode,
  isNonEmptyString,
  isRecord,
} from "../shared/shift-common.ts";

export const HISTORY_ENABLED_KEY = "rental_tatchan_history_enabled_v1";
export const HISTORY_ENTRIES_KEY = "rental_tatchan_history_v1";
export const MAX_HISTORY_ENTRIES = 20;

const ISO_TIMESTAMP_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const HISTORY_ID_RE = /^[a-z0-9-]{4,80}$/i;

export type HistoryRoleId = "running-coach" | "automation-engineer";

export type SavedHistoryEntry =
  | {
      readonly schemaVersion: 1;
      readonly id: string;
      readonly roleId: "running-coach";
      readonly title: string;
      readonly savedAt: string;
      readonly response: RunningCoachResponse;
    }
  | {
      readonly schemaVersion: 1;
      readonly id: string;
      readonly roleId: "automation-engineer";
      readonly title: string;
      readonly savedAt: string;
      readonly response: AutomationEngineerResponse;
    };

export interface LocalHistoryState {
  readonly enabled: boolean;
  readonly entries: readonly SavedHistoryEntry[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserStorage(): StorageLike | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isHistoryEligibleRole(roleId: string): roleId is HistoryRoleId {
  // Align device-local auto-save policy with SHIFT_USER_MEMORY_POLICY (excludes minors & sensitive counseling).
  return (
    (roleId === "running-coach" || roleId === "automation-engineer") &&
    SHIFT_USER_MEMORY_POLICY[roleId] === "opt_in"
  );
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_RE.test(value)) {
    return false;
  }
  if (Number.isNaN(Date.parse(value))) {
    return false;
  }
  const [datePart] = value.split("T");
  const [year, month, day] = (datePart ?? "").split("-").map(Number);
  const check = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === (month ?? 1) - 1 &&
    check.getUTCDate() === day
  );
}

function normalizeAppliedPrinciples(
  raw: unknown,
): readonly AppliedPrinciple[] | undefined {
  if (!isAppliedPrincipleArray(raw) || raw.length === 0) {
    return undefined;
  }
  return raw.map((item) => ({
    id: item.id,
    kind: item.kind,
    content: item.content.trim(),
  }));
}

function truncateTitle(raw: string, maxChars = 120): string {
  return Array.from(raw.trim()).slice(0, maxChars).join("");
}

function normalizeSavedHistoryEntry(value: unknown): SavedHistoryEntry | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    value.schemaVersion !== 1 ||
    typeof value.id !== "string" ||
    !HISTORY_ID_RE.test(value.id) ||
    !isNonEmptyString(value.title) ||
    Array.from(value.title.trim()).length > 200 ||
    !isValidIsoTimestamp(value.savedAt) ||
    !isRecord(value.response) ||
    !isGenerationMode(value.response.mode) ||
    !isValidIsoTimestamp(value.response.generatedAt)
  ) {
    return null;
  }

  const title = truncateTitle(value.title, 200);
  if (title.length === 0) {
    return null;
  }

  // Rebuild canonical objects with only allow-listed keys so tampered extra fields are stripped.
  const appliedPrinciples = normalizeAppliedPrinciples(
    value.response.appliedPrinciples,
  );
  if (
    value.roleId === "running-coach" &&
    isHistoryEligibleRole(value.roleId) &&
    isRunningCoachPlan(value.response.plan)
  ) {
    return {
      schemaVersion: 1,
      id: value.id,
      roleId: "running-coach",
      title,
      savedAt: value.savedAt,
      response: {
        plan: value.response.plan,
        mode: value.response.mode,
        generatedAt: value.response.generatedAt,
        ...(appliedPrinciples !== undefined ? { appliedPrinciples } : {}),
      },
    };
  }
  if (
    value.roleId === "automation-engineer" &&
    isHistoryEligibleRole(value.roleId) &&
    isAutomationBlueprint(value.response.blueprint)
  ) {
    return {
      schemaVersion: 1,
      id: value.id,
      roleId: "automation-engineer",
      title,
      savedAt: value.savedAt,
      response: {
        blueprint: value.response.blueprint,
        mode: value.response.mode,
        generatedAt: value.response.generatedAt,
        ...(appliedPrinciples !== undefined ? { appliedPrinciples } : {}),
      },
    };
  }
  return null;
}

export function loadLocalHistoryState(
  storage: StorageLike | null = getBrowserStorage(),
): LocalHistoryState {
  if (!storage) {
    return { enabled: false, entries: [] };
  }

  let enabled = false;
  try {
    enabled = storage.getItem(HISTORY_ENABLED_KEY) === "1";
  } catch {
    return { enabled: false, entries: [] };
  }

  try {
    const raw = storage.getItem(HISTORY_ENTRIES_KEY);
    if (!raw) {
      return { enabled, entries: [] };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { enabled, entries: [] };
    }
    const seenIds = new Set<string>();
    const validEntries: SavedHistoryEntry[] = [];
    for (const item of parsed) {
      if (validEntries.length >= MAX_HISTORY_ENTRIES) {
        break;
      }
      const normalized = normalizeSavedHistoryEntry(item);
      if (normalized !== null && !seenIds.has(normalized.id)) {
        seenIds.add(normalized.id);
        validEntries.push(normalized);
      }
    }
    return { enabled, entries: validEntries };
  } catch {
    return { enabled, entries: [] };
  }
}

export function persistHistoryEnabled(
  enabled: boolean,
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) {
    return false;
  }
  try {
    if (enabled) {
      storage.setItem(HISTORY_ENABLED_KEY, "1");
    } else {
      storage.removeItem(HISTORY_ENABLED_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

function persistHistoryEntries(
  entries: readonly SavedHistoryEntry[],
  storage: StorageLike | null,
): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(
      HISTORY_ENTRIES_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ENTRIES)),
    );
    return true;
  } catch {
    return false;
  }
}

export function createSavedHistoryEntry(
  deliverable: ChatDeliverable,
  id: string,
  nowIso: string = new Date().toISOString(),
): SavedHistoryEntry | null {
  if (
    !isHistoryEligibleRole(deliverable.roleId) ||
    !HISTORY_ID_RE.test(id) ||
    !isValidIsoTimestamp(nowIso) ||
    !isGenerationMode(deliverable.response.mode) ||
    !isValidIsoTimestamp(deliverable.response.generatedAt)
  ) {
    return null;
  }
  // Omit the raw request object; note that generated response text may reflect custom notes/pain points.
  const appliedPrinciples = normalizeAppliedPrinciples(
    deliverable.response.appliedPrinciples,
  );
  if (
    deliverable.roleId === "running-coach" &&
    isRunningCoachPlan(deliverable.response.plan)
  ) {
    const title = truncateTitle(deliverable.response.plan.weeklyTheme, 120);
    if (title.length === 0) {
      return null;
    }
    return {
      schemaVersion: 1,
      id,
      roleId: "running-coach",
      title,
      savedAt: nowIso,
      response: {
        plan: deliverable.response.plan,
        mode: deliverable.response.mode,
        generatedAt: deliverable.response.generatedAt,
        ...(appliedPrinciples !== undefined ? { appliedPrinciples } : {}),
      },
    };
  }
  if (
    deliverable.roleId === "automation-engineer" &&
    isAutomationBlueprint(deliverable.response.blueprint)
  ) {
    const title = truncateTitle(deliverable.response.blueprint.headline, 120);
    if (title.length === 0) {
      return null;
    }
    return {
      schemaVersion: 1,
      id,
      roleId: "automation-engineer",
      title,
      savedAt: nowIso,
      response: {
        blueprint: deliverable.response.blueprint,
        mode: deliverable.response.mode,
        generatedAt: deliverable.response.generatedAt,
        ...(appliedPrinciples !== undefined ? { appliedPrinciples } : {}),
      },
    };
  }
  return null;
}

export interface HistoryMutationResult {
  readonly entries: readonly SavedHistoryEntry[];
  readonly persisted: boolean;
}

export function appendHistoryEntry(
  current: readonly SavedHistoryEntry[],
  entry: SavedHistoryEntry,
  storage: StorageLike | null = getBrowserStorage(),
): HistoryMutationResult {
  const next = [entry, ...current.filter((item) => item.id !== entry.id)].slice(
    0,
    MAX_HISTORY_ENTRIES,
  );
  return { entries: next, persisted: persistHistoryEntries(next, storage) };
}

export function removeHistoryEntry(
  current: readonly SavedHistoryEntry[],
  id: string,
  storage: StorageLike | null = getBrowserStorage(),
): HistoryMutationResult {
  const next = current.filter((item) => item.id !== id);
  return { entries: next, persisted: persistHistoryEntries(next, storage) };
}

export function clearHistoryEntries(
  storage: StorageLike | null = getBrowserStorage(),
): HistoryMutationResult {
  let persisted = false;
  if (storage) {
    try {
      storage.removeItem(HISTORY_ENTRIES_KEY);
      persisted = true;
    } catch {
      persisted = false;
    }
  }
  return { entries: [], persisted };
}

export function toDeliverableFromHistory(
  entry: SavedHistoryEntry,
): ChatDeliverable {
  // restoredFromHistory prevents Copy/Adjust from emitting fabricated DEFAULT_*_REQUEST values.
  if (entry.roleId === "running-coach") {
    return {
      roleId: "running-coach",
      request: DEFAULT_RUNNING_COACH_REQUEST,
      response: entry.response,
      restoredFromHistory: true,
    };
  }
  return {
    roleId: "automation-engineer",
    request: DEFAULT_AUTOMATION_ENGINEER_REQUEST,
    response: entry.response,
    restoredFromHistory: true,
  };
}
