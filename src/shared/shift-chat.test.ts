import { describe, expect, it } from "vitest";
import { buildRuleBasedAutomationBlueprint } from "./automation-engineer.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  MAX_CURRENT_LEVEL_LENGTH,
  type RunnerCategory,
  type TargetDistance,
  buildRuleBasedRunningPlan,
  validateRunningCoachRequest,
} from "./running-coach.ts";
import {
  applyQuickReply,
  buildLevelPresets,
  completeGeneration,
  createInitialChatState,
  failGeneration,
  getCustomInputConfig,
  getIntakeProgress,
  getLatestDeliverable,
  getQuickReplies,
  goBackOneStep,
  openCustomInput,
  submitCustomInput,
  validateCustomChatInput,
} from "./shift-chat.ts";
import { SHIFT_ROLES, type ShiftRole } from "./shifts.ts";
import { buildRuleBasedWhylyTutorPlan } from "./whyly-tutor.ts";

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

describe("shift-chat unified state machine", () => {
  it("lists all three available roles on initial greeting and handles empty roles", () => {
    const state = createInitialChatState(SHIFT_ROLES);
    const replies = getQuickReplies(state, SHIFT_ROLES, "idle");

    expect(state.step).toBe("select_role");
    expect(replies).toHaveLength(3);
    expect(
      replies.every((r) => r.kind === "select_role" && r.badge === "出勤可能"),
    ).toBe(true);

    const empty = createInitialChatState([]);
    expect(getQuickReplies(empty, [], "idle")).toEqual([]);
  });

  it("supports custom coming_soon roles and returns to role selection", () => {
    const roles: readonly ShiftRole[] = SHIFT_ROLES.slice(0, 2).map((role) =>
      role.id === "whyly-tutor" ? { ...role, status: "coming_soon" } : role,
    );
    let state = createInitialChatState(roles);
    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "家庭教師のたっちゃん",
        roleId: "whyly-tutor",
      },
      roles,
    ).state;

    expect(state.step).toBe("coming_soon");
    expect(state.messages.at(-1)?.kind).toBe("coming_soon");
    expect(
      getQuickReplies(state, roles, "idle").some(
        (r) => r.kind === "back_to_roles",
      ),
    ).toBe(true);
  });

  it("builds valid level presets for all running categories and distances", () => {
    for (const category of ALL_CATEGORIES) {
      for (const distance of ALL_DISTANCES) {
        const presets = buildLevelPresets(category, distance);
        expect(presets.length).toBeGreaterThanOrEqual(4);
        for (const preset of presets) {
          expect(preset.value.length).toBeLessThanOrEqual(
            MAX_CURRENT_LEVEL_LENGTH,
          );
        }
      }
    }
  });

  it("completes running-coach 6-step flow and adjusts lighter until minimum", () => {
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

    const done = applyQuickReply(
      state,
      { kind: "set_note", label: "特になし", value: "" },
      SHIFT_ROLES,
    );
    expect(done.effect.kind).toBe("generate");
    if (done.effect.kind === "generate") {
      expect(done.effect.payload.kind).toBe("running-coach");
      expect(validateRunningCoachRequest(done.effect.payload.request).ok).toBe(
        true,
      );
    }

    const delivered = completeGeneration(done.state, {
      roleId: "running-coach",
      request: {
        ...DEFAULT_RUNNING_COACH_REQUEST,
        weeklySessions: 2,
        fatigueLevel: "high",
      },
      response: {
        plan: buildRuleBasedRunningPlan({
          ...DEFAULT_RUNNING_COACH_REQUEST,
          weeklySessions: 2,
          fatigueLevel: "high",
        }),
        mode: "rule_based",
        generatedAt: "2026-12-28T12:00:00.000Z",
      },
    });
    expect(getLatestDeliverable(delivered.messages)?.deliverable.roleId).toBe(
      "running-coach",
    );
    expect(
      getQuickReplies(delivered, SHIFT_ROLES, "idle").some(
        (r) => r.kind === "adjust_deliverable",
      ),
    ).toBe(false);
  });

  it("completes whyly-tutor 6-step flow, delivers plan, and adjusts simpler", () => {
    let state = createInitialChatState(SHIFT_ROLES);
    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "家庭教師のたっちゃん",
        roleId: "whyly-tutor",
      },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 1, total: 6 });

    state = applyQuickReply(
      state,
      { kind: "set_tutor_grade", label: "中学生", value: "middle_school" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_tutor_subject", label: "数学・算数", value: "math" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_tutor_topic",
        label: "一次関数のグラフと傾き",
        value: "一次関数のグラフと傾き",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_tutor_stuck",
        label: "公式の意味",
        value: "formula_meaning",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_tutor_style",
        label: "1ステップずつ順番に",
        value: "step_by_step",
      },
      SHIFT_ROLES,
    ).state;

    const gen = applyQuickReply(
      state,
      { kind: "set_tutor_note", label: "特になし", value: "" },
      SHIFT_ROLES,
    );
    expect(gen.effect.kind).toBe("generate");
    if (
      gen.effect.kind !== "generate" ||
      gen.effect.payload.kind !== "whyly-tutor"
    ) {
      throw new Error("expected whyly-tutor generate effect");
    }

    const delivered = completeGeneration(gen.state, {
      roleId: "whyly-tutor",
      request: gen.effect.payload.request,
      response: {
        plan: buildRuleBasedWhylyTutorPlan(gen.effect.payload.request),
        mode: "rule_based",
        generatedAt: "2026-12-28T12:00:00.000Z",
      },
    });
    const replies = getQuickReplies(delivered, SHIFT_ROLES, "copied");
    expect(replies.find((r) => r.kind === "copy_deliverable")?.label).toBe(
      "コピーしました",
    );
    expect(replies.find((r) => r.kind === "adjust_deliverable")?.label).toBe(
      "もっとやさしく言い換える",
    );

    const simpler = applyQuickReply(
      delivered,
      { kind: "adjust_deliverable", label: "もっとやさしく言い換える" },
      SHIFT_ROLES,
    );
    expect(simpler.effect.kind).toBe("generate");
    expect(simpler.state.pendingIntroText).toBeTruthy();
  });

  it("completes automation-engineer 7-step flow including custom pain input and simplify", () => {
    let state = createInitialChatState(SHIFT_ROLES);
    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "仕組み化担当のたっちゃん",
        roleId: "automation-engineer",
      },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 1, total: 7 });

    state = applyQuickReply(
      state,
      { kind: "set_auto_domain", label: "開発・AI・MCP連携", value: "dev_mcp" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_auto_scale", label: "1人で運用", value: "solo" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_auto_tool",
        label: "スクリプトやWebアプリを一部運用中",
        value: "manual_code",
      },
      SHIFT_ROLES,
    ).state;

    expect(getCustomInputConfig(state.step)).not.toBeNull();
    state = openCustomInput(state);
    expect(validateCustomChatInput(state.step, "   ").ok).toBe(false);
    const customPain = submitCustomInput(state, "  MCPツール整理が大変  ");
    expect(customPain.ok).toBe(true);
    if (!customPain.ok) return;
    state = customPain.transition.state;

    state = goBackOneStep(state);
    expect(state.step).toBe("ask_auto_pain");
    state = applyQuickReply(
      state,
      {
        kind: "set_auto_pain",
        label: "MCP連携",
        value: "MCP連携を最小化したい",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_auto_comfort",
        label: "自分でコードを書いて運用できる",
        value: "developer",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_auto_budget",
        label: "まずは無料枠だけで始めたい",
        value: "free_first",
      },
      SHIFT_ROLES,
    ).state;

    const gen = applyQuickReply(
      state,
      { kind: "set_auto_note", label: "特になし", value: "" },
      SHIFT_ROLES,
    );
    expect(gen.effect.kind).toBe("generate");
    if (
      gen.effect.kind !== "generate" ||
      gen.effect.payload.kind !== "automation-engineer"
    ) {
      throw new Error("expected automation-engineer generate effect");
    }

    const delivered = completeGeneration(gen.state, {
      roleId: "automation-engineer",
      request: gen.effect.payload.request,
      response: {
        blueprint: buildRuleBasedAutomationBlueprint(
          gen.effect.payload.request,
        ),
        mode: "rule_based",
        generatedAt: "2026-12-28T12:00:00.000Z",
      },
    });
    const simpler = applyQuickReply(
      delivered,
      { kind: "adjust_deliverable", label: "もっとシンプルにする" },
      SHIFT_ROLES,
    );
    expect(simpler.effect.kind).toBe("generate");
    if (
      simpler.effect.kind === "generate" &&
      simpler.effect.payload.kind === "automation-engineer"
    ) {
      expect(simpler.effect.payload.request.techComfort).toBe("ai_assisted");
    }
  });

  it("blocks out-of-step transitions, non-generating completion/failure, and closed custom submits", () => {
    const initial = createInitialChatState(SHIFT_ROLES);
    expect(
      applyQuickReply(
        initial,
        { kind: "set_tutor_note", label: "bad", value: "" },
        SHIFT_ROLES,
      ).state,
    ).toBe(initial);
    expect(
      applyQuickReply(
        initial,
        { kind: "set_auto_note", label: "bad", value: "" },
        SHIFT_ROLES,
      ).state,
    ).toBe(initial);
    expect(
      completeGeneration(initial, {
        roleId: "running-coach",
        request: DEFAULT_RUNNING_COACH_REQUEST,
        response: {
          plan: buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST),
          mode: "rule_based",
          generatedAt: "2026-12-28T12:00:00.000Z",
        },
      }),
    ).toBe(initial);
    expect(failGeneration(initial, ["x"])).toBe(initial);
    expect(submitCustomInput(initial, "text").ok).toBe(false);

    let atGen = applyQuickReply(
      initial,
      {
        kind: "select_role",
        label: "家庭教師のたっちゃん",
        roleId: "whyly-tutor",
      },
      SHIFT_ROLES,
    ).state;
    atGen = applyQuickReply(
      atGen,
      { kind: "set_tutor_grade", label: "中学生", value: "middle_school" },
      SHIFT_ROLES,
    ).state;
    atGen = applyQuickReply(
      atGen,
      { kind: "set_tutor_subject", label: "数学", value: "math" },
      SHIFT_ROLES,
    ).state;
    atGen = applyQuickReply(
      atGen,
      { kind: "set_tutor_topic", label: "一次関数", value: "一次関数" },
      SHIFT_ROLES,
    ).state;
    atGen = applyQuickReply(
      atGen,
      { kind: "set_tutor_stuck", label: "意味", value: "formula_meaning" },
      SHIFT_ROLES,
    ).state;
    atGen = applyQuickReply(
      atGen,
      {
        kind: "set_tutor_style",
        label: "順番",
        value: "step_by_step",
      },
      SHIFT_ROLES,
    ).state;
    atGen = applyQuickReply(
      atGen,
      { kind: "set_tutor_note", label: "なし", value: "" },
      SHIFT_ROLES,
    ).state;

    // Mismatched role deliverable must be ignored
    expect(
      completeGeneration(atGen, {
        roleId: "running-coach",
        request: DEFAULT_RUNNING_COACH_REQUEST,
        response: {
          plan: buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST),
          mode: "rule_based",
          generatedAt: "2026-12-28T12:00:00.000Z",
        },
      }),
    ).toBe(atGen);

    const errored = failGeneration(atGen, ["dup", "dup"]);
    expect(errored.lastError).toEqual(["dup"]);
    const fallbackErr = failGeneration(atGen, []);
    expect(fallbackErr.lastError).toHaveLength(1);
    expect(
      applyQuickReply(
        errored,
        { kind: "retry", label: "もう一度試す" },
        SHIFT_ROLES,
      ).effect.kind,
    ).toBe("generate");
    expect(
      applyQuickReply(
        errored,
        { kind: "restart_role", label: "条件をやり直す" },
        SHIFT_ROLES,
      ).state.step,
    ).toBe("ask_tutor_grade");
    expect(
      applyQuickReply(
        errored,
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
        SHIFT_ROLES,
      ).state.step,
    ).toBe("select_role");
  });
});
