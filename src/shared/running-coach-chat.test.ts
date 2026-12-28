import { describe, expect, it } from "vitest";
import {
  applyQuickReply,
  buildLevelPresets,
  buildLighterRequest,
  closeCustomInput,
  completeGeneration,
  createInitialChatState,
  failGeneration,
  getIntakeProgress,
  getLatestDeliveredPlan,
  getQuickReplies,
  goBackOneStep,
  openCustomInput,
  submitCustomInput,
  validateCustomChatInput,
} from "./running-coach-chat.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  MAX_CURRENT_LEVEL_LENGTH,
  MAX_NOTE_LENGTH,
  MIN_WEEKLY_SESSIONS,
  type RunnerCategory,
  type TargetDistance,
  buildRuleBasedRunningPlan,
  validateRunningCoachRequest,
} from "./running-coach.ts";
import { SHIFT_ROLES } from "./shifts.ts";

const ALL_CATEGORIES: readonly RunnerCategory[] = [
  "middle_school",
  "high_school",
  "citizen",
];

const ALL_DISTANCES: readonly TargetDistance[] = [
  "1500m",
  "3000m",
  "5000m",
  "10km",
  "half",
  "full",
];

describe("running-coach-chat domain", () => {
  it("creates initial greeting and role quick replies", () => {
    const state = createInitialChatState(SHIFT_ROLES);
    const replies = getQuickReplies(state, SHIFT_ROLES, "idle");

    expect(state.step).toBe("select_role");
    expect(state.messages).toHaveLength(1);
    expect(state.messages[0]?.sender).toBe("coach");
    expect(replies).toHaveLength(3);
    expect(replies.map((reply) => reply.kind)).toEqual([
      "select_role",
      "select_role",
      "select_role",
    ]);
  });

  it("handles empty roles safely with an informative greeting and no replies", () => {
    const state = createInitialChatState([]);
    const replies = getQuickReplies(state, [], "idle");

    expect(state.step).toBe("select_role");
    expect(state.messages).toHaveLength(1);
    expect(replies).toEqual([]);
  });

  it("builds valid level presets for every category and distance combination", () => {
    for (const category of ALL_CATEGORIES) {
      for (const distance of ALL_DISTANCES) {
        const presets = buildLevelPresets(category, distance);
        expect(presets.length).toBeGreaterThanOrEqual(4);
        expect(presets.length).toBeLessThanOrEqual(6);
        for (const preset of presets) {
          expect(preset.label.trim().length).toBeGreaterThan(0);
          expect(preset.value.trim().length).toBeGreaterThan(0);
          expect(preset.value.length).toBeLessThanOrEqual(
            MAX_CURRENT_LEVEL_LENGTH,
          );
        }
      }
    }
  });

  it("transitions through coming_soon role and returns to role selection", () => {
    let state = createInitialChatState(SHIFT_ROLES);
    const res1 = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "家庭教師のたっちゃん",
        roleId: "whyly-tutor",
      },
      SHIFT_ROLES,
    );
    state = res1.state;

    expect(state.step).toBe("coming_soon");
    expect(state.messages.at(-1)?.kind).toBe("coming_soon");

    const replies = getQuickReplies(state, SHIFT_ROLES, "idle");
    expect(replies.some((r) => r.kind === "select_role")).toBe(true);
    expect(replies.some((r) => r.kind === "back_to_roles")).toBe(true);

    const res2 = applyQuickReply(
      state,
      { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      SHIFT_ROLES,
    );
    expect(res2.state.step).toBe("select_role");
    expect(res2.state.selectedRoleId).toBeNull();
  });

  it("completes the full 6-step intake flow with quick replies only", () => {
    let state = createInitialChatState(SHIFT_ROLES);

    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "陸上コーチのたっちゃん",
        roleId: "running-coach",
      },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 1, total: 6 });

    state = applyQuickReply(
      state,
      { kind: "set_category", label: "中学生", value: "middle_school" },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 2, total: 6 });

    state = applyQuickReply(
      state,
      { kind: "set_distance", label: "3000m", value: "3000m" },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 3, total: 6 });

    const levelPreset = buildLevelPresets("middle_school", "3000m")[1];
    expect(levelPreset).toBeDefined();
    state = applyQuickReply(
      state,
      {
        kind: "set_level",
        label: levelPreset?.label ?? "",
        value: levelPreset?.value ?? "",
      },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 4, total: 6 });

    state = applyQuickReply(
      state,
      { kind: "set_sessions", label: "週4回", value: 4 },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 5, total: 6 });

    state = applyQuickReply(
      state,
      { kind: "set_fatigue", label: "ふつう", value: "moderate" },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 6, total: 6 });

    const finalTransition = applyQuickReply(
      state,
      { kind: "set_note", label: "特になし（おまかせ）", value: "" },
      SHIFT_ROLES,
    );

    expect(finalTransition.state.step).toBe("generating");
    expect(finalTransition.effect.kind).toBe("generate");
    if (finalTransition.effect.kind === "generate") {
      const validation = validateRunningCoachRequest(
        finalTransition.effect.request,
      );
      expect(validation.ok).toBe(true);
      expect(finalTransition.effect.request.runnerCategory).toBe(
        "middle_school",
      );
      expect(finalTransition.effect.request.targetDistance).toBe("3000m");
      expect(finalTransition.effect.request.weeklySessions).toBe(4);
      expect(finalTransition.effect.request.fatigueLevel).toBe("moderate");
      expect(finalTransition.effect.request.note).toBe("");
    }
  });

  it("rewinds one intake step safely via goBackOneStep and leaves other steps untouched", () => {
    let state = createInitialChatState(SHIFT_ROLES);
    expect(goBackOneStep(state)).toBe(state);

    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "陸上コーチのたっちゃん",
        roleId: "running-coach",
      },
      SHIFT_ROLES,
    ).state;
    expect(goBackOneStep(state)).toBe(state);

    const atCategory = state;
    state = applyQuickReply(
      state,
      { kind: "set_category", label: "市民ランナー", value: "citizen" },
      SHIFT_ROLES,
    ).state;
    expect(state.step).toBe("ask_distance");

    const rewound = goBackOneStep(state);
    expect(rewound.step).toBe("ask_category");
    expect(rewound.messages).toHaveLength(atCategory.messages.length);
    expect(rewound.messages.at(-1)?.id).toBe(atCategory.messages.at(-1)?.id);
  });

  it("supports opening, validating, closing, and submitting custom input", () => {
    let state = createInitialChatState(SHIFT_ROLES);
    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "陸上コーチのたっちゃん",
        roleId: "running-coach",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_category", label: "市民ランナー", value: "citizen" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_distance", label: "10km", value: "10km" },
      SHIFT_ROLES,
    ).state;

    state = openCustomInput(state);
    expect(state.isCustomInputOpen).toBe(true);

    expect(validateCustomChatInput("ask_level", "   ").ok).toBe(false);
    expect(
      validateCustomChatInput(
        "ask_level",
        "a".repeat(MAX_CURRENT_LEVEL_LENGTH + 1),
      ).ok,
    ).toBe(false);
    expect(
      validateCustomChatInput("ask_note", "a".repeat(MAX_NOTE_LENGTH + 1)).ok,
    ).toBe(false);

    const closed = closeCustomInput(state);
    expect(closed.isCustomInputOpen).toBe(false);

    const submitted = submitCustomInput(state, "  10km 44分30秒  ");
    expect(submitted.ok).toBe(true);
    if (submitted.ok) {
      expect(submitted.transition.state.step).toBe("ask_sessions");
      expect(submitted.transition.state.isCustomInputOpen).toBe(false);
      expect(submitted.transition.state.draft.currentLevel).toBe(
        "10km 44分30秒",
      );
    }
  });

  it("adjusts requests lighter step-by-step without mutating source request", () => {
    const original = {
      ...DEFAULT_RUNNING_COACH_REQUEST,
      fatigueLevel: "low" as const,
      weeklySessions: 3,
    };

    const step1 = buildLighterRequest(original);
    expect(step1?.nextRequest.fatigueLevel).toBe("moderate");
    expect(step1?.nextRequest.weeklySessions).toBe(3);
    expect(original.fatigueLevel).toBe("low");

    const step2 = step1 ? buildLighterRequest(step1.nextRequest) : null;
    expect(step2?.nextRequest.fatigueLevel).toBe("high");
    expect(step2?.nextRequest.weeklySessions).toBe(3);

    const step3 = step2 ? buildLighterRequest(step2.nextRequest) : null;
    expect(step3?.nextRequest.fatigueLevel).toBe("high");
    expect(step3?.nextRequest.weeklySessions).toBe(MIN_WEEKLY_SESSIONS);

    const step4 = step3 ? buildLighterRequest(step3.nextRequest) : null;
    expect(step4).toBeNull();
  });

  it("completes delivery, supports make_lighter, hides make_lighter at minimum, and retries errors", () => {
    let state = createInitialChatState(SHIFT_ROLES);
    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "陸上コーチのたっちゃん",
        roleId: "running-coach",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_category", label: "市民ランナー", value: "citizen" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_distance", label: "10km", value: "10km" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_level", label: "50分", value: "10km 50分" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_sessions", label: "週2回", value: 2 },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_fatigue", label: "疲れ気味", value: "high" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_note", label: "特になし", value: "" },
      SHIFT_ROLES,
    ).state;

    const failed = failGeneration(state, ["少し時間をおいてください。"]);
    expect(failed.step).toBe("error");
    expect(failed.messages.at(-1)?.kind).toBe("error");

    const retried = applyQuickReply(
      failed,
      { kind: "retry", label: "もう一度試す" },
      SHIFT_ROLES,
    );
    expect(retried.state.step).toBe("generating");
    expect(retried.effect.kind).toBe("generate");

    const delivered = completeGeneration(retried.state, {
      plan: buildRuleBasedRunningPlan(
        retried.state.pendingRequest ?? DEFAULT_RUNNING_COACH_REQUEST,
      ),
      mode: "rule_based",
      generatedAt: "2026-12-28T12:00:00.000Z",
    });

    expect(delivered.step).toBe("delivered");
    expect(getLatestDeliveredPlan(delivered.messages)?.response.mode).toBe(
      "rule_based",
    );

    const repliesAtMin = getQuickReplies(delivered, SHIFT_ROLES, "copied");
    expect(repliesAtMin.some((reply) => reply.kind === "make_lighter")).toBe(
      false,
    );
    expect(
      repliesAtMin.find((reply) => reply.kind === "copy_plan")?.label,
    ).toBe("コピーしました");
  });

  it("includes coach intro message when completing a make_lighter regeneration", () => {
    let state = createInitialChatState(SHIFT_ROLES);
    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "陸上コーチのたっちゃん",
        roleId: "running-coach",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_category", label: "市民ランナー", value: "citizen" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_distance", label: "10km", value: "10km" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_level", label: "50分", value: "10km 50分" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_sessions", label: "週4回", value: 4 },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_fatigue", label: "ふつう", value: "moderate" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_note", label: "特になし", value: "" },
      SHIFT_ROLES,
    ).state;
    state = completeGeneration(state, {
      plan: buildRuleBasedRunningPlan(
        state.pendingRequest ?? DEFAULT_RUNNING_COACH_REQUEST,
      ),
      mode: "rule_based",
      generatedAt: "2026-12-28T12:00:00.000Z",
    });

    const lighter = applyQuickReply(
      state,
      { kind: "make_lighter", label: "もう少し軽めにする" },
      SHIFT_ROLES,
    );
    expect(lighter.effect.kind).toBe("generate");
    expect(lighter.state.pendingIntroText).toBeTruthy();

    const failed = failGeneration(lighter.state, ["一時エラー"]);
    expect(failed.pendingIntroText).toBe(lighter.state.pendingIntroText);

    const retried = applyQuickReply(
      failed,
      { kind: "retry", label: "もう一度試す" },
      SHIFT_ROLES,
    );
    const secondDelivered = completeGeneration(retried.state, {
      plan: buildRuleBasedRunningPlan(
        retried.state.pendingRequest ?? DEFAULT_RUNNING_COACH_REQUEST,
      ),
      mode: "rule_based",
      generatedAt: "2026-12-28T12:01:00.000Z",
    });

    const tail = secondDelivered.messages.slice(-2);
    expect(tail[0]?.kind).toBe("text");
    expect(tail[0]?.sender).toBe("coach");
    expect(tail[1]?.kind).toBe("plan");
    expect(secondDelivered.pendingIntroText).toBeNull();
  });

  it("ignores out-of-step transitions, non-generating completion/failure, and unknown roleId", () => {
    const initial = createInitialChatState(SHIFT_ROLES);

    expect(
      applyQuickReply(
        initial,
        { kind: "set_note", label: "skip", value: "" },
        SHIFT_ROLES,
      ).state,
    ).toBe(initial);
    expect(
      applyQuickReply(initial, { kind: "retry", label: "retry" }, SHIFT_ROLES)
        .state,
    ).toBe(initial);
    expect(
      applyQuickReply(
        initial,
        { kind: "make_lighter", label: "lighter" },
        SHIFT_ROLES,
      ).state,
    ).toBe(initial);
    expect(
      applyQuickReply(
        initial,
        {
          kind: "select_role",
          label: "unknown",
          roleId: "unknown" as "running-coach",
        },
        SHIFT_ROLES,
      ).state,
    ).toBe(initial);
    expect(
      completeGeneration(initial, {
        plan: buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST),
        mode: "rule_based",
        generatedAt: "2026-12-28T12:00:00.000Z",
      }),
    ).toBe(initial);
    expect(failGeneration(initial, ["error"])).toBe(initial);

    let atNote = applyQuickReply(
      initial,
      {
        kind: "select_role",
        label: "陸上コーチのたっちゃん",
        roleId: "running-coach",
      },
      SHIFT_ROLES,
    ).state;
    atNote = applyQuickReply(
      atNote,
      { kind: "set_category", label: "市民ランナー", value: "citizen" },
      SHIFT_ROLES,
    ).state;
    atNote = applyQuickReply(
      atNote,
      { kind: "set_distance", label: "10km", value: "10km" },
      SHIFT_ROLES,
    ).state;
    atNote = applyQuickReply(
      atNote,
      { kind: "set_level", label: "50分", value: "10km 50分" },
      SHIFT_ROLES,
    ).state;
    atNote = applyQuickReply(
      atNote,
      { kind: "set_sessions", label: "週4回", value: 4 },
      SHIFT_ROLES,
    ).state;
    atNote = applyQuickReply(
      atNote,
      { kind: "set_fatigue", label: "ふつう", value: "moderate" },
      SHIFT_ROLES,
    ).state;

    expect(submitCustomInput(atNote, "閉じたまま").ok).toBe(false);
    expect(
      validateCustomChatInput("ask_level", "a".repeat(MAX_CURRENT_LEVEL_LENGTH))
        .ok,
    ).toBe(true);
    expect(
      validateCustomChatInput("ask_note", "a".repeat(MAX_NOTE_LENGTH)).ok,
    ).toBe(true);

    const openedNote = openCustomInput(atNote);
    const customNoteSubmitted = submitCustomInput(openedNote, " 記録会が近い ");
    expect(customNoteSubmitted.ok).toBe(true);
    if (customNoteSubmitted.ok) {
      expect(customNoteSubmitted.transition.state.step).toBe("generating");
      expect(customNoteSubmitted.transition.state.draft.note).toBe(
        "記録会が近い",
      );

      expect(
        applyQuickReply(
          customNoteSubmitted.transition.state,
          { kind: "back_to_roles", label: "戻る" },
          SHIFT_ROLES,
        ).state,
      ).toBe(customNoteSubmitted.transition.state);

      const fallbackError = failGeneration(
        customNoteSubmitted.transition.state,
        [],
      );
      expect(fallbackError.step).toBe("error");
      expect(fallbackError.lastError).toHaveLength(1);

      const restarted = applyQuickReply(
        fallbackError,
        { kind: "restart_coach", label: "条件をやり直す" },
        SHIFT_ROLES,
      );
      expect(restarted.state.step).toBe("ask_category");
    }
  });
});
