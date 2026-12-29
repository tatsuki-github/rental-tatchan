import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
  buildRuleBasedAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import {
  DEFAULT_LIFE_COUNSELOR_REQUEST,
  buildRuleBasedLifeCounselorNote,
} from "../shared/life-counselor.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  buildRuleBasedRunningPlan,
} from "../shared/running-coach.ts";
import {
  DEFAULT_WHYLY_TUTOR_REQUEST,
  buildRuleBasedWhylyTutorPlan,
} from "../shared/whyly-tutor.ts";
import {
  HISTORY_ENABLED_KEY,
  HISTORY_ENTRIES_KEY,
  MAX_HISTORY_ENTRIES,
  type StorageLike,
  appendHistoryEntry,
  clearHistoryEntries,
  createSavedHistoryEntry,
  isHistoryEligibleRole,
  loadLocalHistoryState,
  persistHistoryEnabled,
  removeHistoryEntry,
  toDeliverableFromHistory,
} from "./history-storage.ts";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe("history-storage (opt-in device-local history)", () => {
  it("defaults to disabled and excludes whyly-tutor and life-counselor from auto-saving", () => {
    const storage = createMemoryStorage();
    expect(loadLocalHistoryState(storage)).toEqual({
      enabled: false,
      entries: [],
    });

    expect(isHistoryEligibleRole("running-coach")).toBe(true);
    expect(isHistoryEligibleRole("automation-engineer")).toBe(true);
    expect(isHistoryEligibleRole("whyly-tutor")).toBe(false);
    expect(isHistoryEligibleRole("life-counselor")).toBe(false);

    const tutorEntry = createSavedHistoryEntry(
      {
        roleId: "whyly-tutor",
        request: DEFAULT_WHYLY_TUTOR_REQUEST,
        response: {
          plan: buildRuleBasedWhylyTutorPlan(DEFAULT_WHYLY_TUTOR_REQUEST),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:00:00.000Z",
        },
      },
      "hist-tutor-1",
      "2026-12-29T00:00:00.000Z",
    );
    const lifeEntry = createSavedHistoryEntry(
      {
        roleId: "life-counselor",
        request: DEFAULT_LIFE_COUNSELOR_REQUEST,
        response: {
          note: buildRuleBasedLifeCounselorNote(DEFAULT_LIFE_COUNSELOR_REQUEST),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:00:00.000Z",
        },
      },
      "hist-life-1",
      "2026-12-29T00:00:00.000Z",
    );
    expect(tutorEntry).toBeNull();
    expect(lifeEntry).toBeNull();
  });

  it("saves validated entries without a raw request object, strips tampered extra keys, and marks restored deliverables", () => {
    const storage = createMemoryStorage();
    persistHistoryEnabled(true, storage);

    const runningReq = {
      ...DEFAULT_RUNNING_COACH_REQUEST,
      note: "膝が少し張る",
    };
    const autoReq = {
      ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      note: "無料枠優先",
    };
    const runningEntry = createSavedHistoryEntry(
      {
        roleId: "running-coach",
        request: runningReq,
        response: {
          plan: buildRuleBasedRunningPlan(runningReq),
          mode: "ai",
          generatedAt: "2026-12-29T00:00:00.000Z",
          appliedPrinciples: [
            {
              id: "mem-rc-008",
              kind: "constraint",
              content:
                "張りや違和感が出たら『まだ走れるか』ではなく『悪化させず明日も走れるか』で止める。",
            },
          ],
        },
      },
      "hist-run-1",
      "2026-12-29T00:01:00.000Z",
    );
    const autoEntry = createSavedHistoryEntry(
      {
        roleId: "automation-engineer",
        request: autoReq,
        response: {
          blueprint: buildRuleBasedAutomationBlueprint(autoReq),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:02:00.000Z",
        },
      },
      "hist-auto-1",
      "2026-12-29T00:03:00.000Z",
    );
    expect(runningEntry).not.toBeNull();
    expect(autoEntry).not.toBeNull();
    if (!runningEntry || !autoEntry) {
      throw new Error("expected eligible history entries to be created");
    }

    const appendedRun = appendHistoryEntry([], runningEntry, storage);
    const appendedAuto = appendHistoryEntry(
      appendedRun.entries,
      autoEntry,
      storage,
    );
    expect(appendedAuto.persisted).toBe(true);
    expect(appendedAuto.entries.map((e) => e.id)).toEqual([
      "hist-auto-1",
      "hist-run-1",
    ]);

    const rawStored = JSON.parse(
      storage.getItem(HISTORY_ENTRIES_KEY) ?? "[]",
    ) as Record<string, unknown>[];
    expect("request" in (rawStored[0] ?? {})).toBe(false);
    expect("request" in (rawStored[1] ?? {})).toBe(false);
    expect(
      (
        (rawStored[1]?.response as Record<string, unknown>)
          ?.appliedPrinciples as { id: string }[]
      )?.[0]?.id,
    ).toBe("mem-rc-008");

    // Tampered extra keys (like an injected request object or extra fields in appliedPrinciples) must be stripped on read.
    storage.setItem(
      HISTORY_ENTRIES_KEY,
      JSON.stringify([
        {
          ...rawStored[1],
          request: { note: "injected-request" },
          extraBlob: "remove-me",
          response: {
            ...(rawStored[1]?.response as Record<string, unknown>),
            appliedPrinciples: [
              {
                id: "mem-rc-008",
                kind: "constraint",
                content: "張りや違和感が出たら止める。",
                extraField: "strip-me",
              },
            ],
          },
        },
      ]),
    );
    const reloaded = loadLocalHistoryState(storage);
    expect(reloaded.enabled).toBe(true);
    expect(reloaded.entries).toHaveLength(1);
    const firstEntry = reloaded.entries[0];
    if (!firstEntry) {
      throw new Error("expected first reloaded history entry");
    }
    expect("request" in firstEntry).toBe(false);
    expect("extraBlob" in firstEntry).toBe(false);
    expect(
      "extraField" in (firstEntry.response.appliedPrinciples?.[0] ?? {}),
    ).toBe(false);

    // Invalid appliedPrinciples (e.g. PII) is dropped while keeping the saved entry intact.
    storage.setItem(
      HISTORY_ENTRIES_KEY,
      JSON.stringify([
        {
          ...rawStored[0],
          response: {
            ...(rawStored[0]?.response as Record<string, unknown>),
            appliedPrinciples: [
              {
                id: "mem-bad-1",
                kind: "principle",
                content: "user@example.com",
              },
            ],
          },
        },
      ]),
    );
    const sanitized = loadLocalHistoryState(storage);
    expect(sanitized.entries).toHaveLength(1);
    expect(sanitized.entries[0]?.response.appliedPrinciples).toBeUndefined();

    const restored = toDeliverableFromHistory(firstEntry);
    expect(restored.roleId).toBe("running-coach");
    if (restored.roleId !== "running-coach") {
      throw new Error("expected running-coach deliverable");
    }
    expect(restored.restoredFromHistory).toBe(true);

    const afterRemove = removeHistoryEntry(
      appendedAuto.entries,
      "hist-auto-1",
      storage,
    );
    expect(afterRemove.entries.map((e) => e.id)).toEqual(["hist-run-1"]);
    const cleared = clearHistoryEntries(storage);
    expect(cleared.persisted).toBe(true);
    expect(cleared.entries).toEqual([]);
    expect(loadLocalHistoryState(storage).entries).toEqual([]);
  });

  it("caps entries at MAX_HISTORY_ENTRIES, handles rollover/duplicates/emoji titles, and fails closed on storage errors", () => {
    const storage = createMemoryStorage();
    storage.setItem(HISTORY_ENABLED_KEY, "1");
    const plan = buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST);
    let entries = [] as readonly NonNullable<
      ReturnType<typeof createSavedHistoryEntry>
    >[];
    for (let i = 0; i < MAX_HISTORY_ENTRIES + 5; i += 1) {
      const entry = createSavedHistoryEntry(
        {
          roleId: "running-coach",
          request: DEFAULT_RUNNING_COACH_REQUEST,
          response: {
            plan,
            mode: "rule_based",
            generatedAt: "2026-12-29T00:00:00.000Z",
          },
        },
        `hist-item-${i}`,
        "2026-12-29T00:00:00.000Z",
      );
      if (entry) {
        entries = appendHistoryEntry(entries, entry, storage).entries;
      }
    }
    expect(entries).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(entries[0]?.id).toBe(`hist-item-${MAX_HISTORY_ENTRIES + 4}`);

    // Surrogate-pair-safe trimming and whitespace-only title rejection.
    const emojiEntry = createSavedHistoryEntry(
      {
        roleId: "running-coach",
        request: DEFAULT_RUNNING_COACH_REQUEST,
        response: {
          plan: { ...plan, weeklyTheme: "  🏃".repeat(70) },
          mode: "rule_based",
          generatedAt: "2026-12-29T00:00:00.000Z",
        },
      },
      "hist-emoji-1",
      "2026-12-29T00:00:00.000Z",
    );
    expect(emojiEntry).not.toBeNull();
    expect(emojiEntry?.title).not.toMatch(/[\uD800-\uDBFF]$/);

    expect(
      createSavedHistoryEntry(
        {
          roleId: "running-coach",
          request: DEFAULT_RUNNING_COACH_REQUEST,
          response: {
            plan: { ...plan, weeklyTheme: "   " },
            mode: "rule_based",
            generatedAt: "2026-12-29T00:00:00.000Z",
          },
        },
        "hist-empty-1",
        "2026-12-29T00:00:00.000Z",
      ),
    ).toBeNull();

    // Inject malformed, forbidden role, calendar rollover, duplicate ID, and bad JSON gracefully.
    storage.setItem(
      HISTORY_ENTRIES_KEY,
      JSON.stringify([
        { roleId: "life-counselor", id: "bad-life" },
        { schemaVersion: 1, id: "bad id!", roleId: "running-coach" },
        { ...entries[0], savedAt: "2026-02-31T00:00:00.000Z" },
        entries[0],
        entries[0],
      ]),
    );
    expect(loadLocalHistoryState(storage).entries).toHaveLength(1);

    storage.setItem(HISTORY_ENTRIES_KEY, "{broken-json");
    expect(loadLocalHistoryState(storage).entries).toEqual([]);

    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(loadLocalHistoryState(throwingStorage)).toEqual({
      enabled: false,
      entries: [],
    });
    expect(persistHistoryEnabled(true, throwingStorage)).toBe(false);
    expect(
      removeHistoryEntry(entries, "hist-item-24", throwingStorage).persisted,
    ).toBe(false);
    expect(clearHistoryEntries(throwingStorage).persisted).toBe(false);
  });
});
