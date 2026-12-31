import { describe, expect, it } from "vitest";
import { buildRuleBasedAutomationBlueprint } from "./automation-engineer.ts";
import { buildRuleBasedLifeCounselorNote } from "./life-counselor.ts";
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
  buildRedoWithReasonTransition,
  buildUrlWithRole,
  completeGeneration,
  createInitialChatState,
  failGeneration,
  getCustomInputConfig,
  getGeneratingStatusPhases,
  getGeneratingStatusText,
  getIntakeProgress,
  getIntakeQuestionCounts,
  getIntakeSummaryChips,
  getLatestDeliverable,
  getQuickReplies,
  goBackOneStep,
  jumpToIntakeStep,
  openCustomInput,
  resolveInitialRoleFromSearch,
  setIntakeDepth,
  showSampleDeliverable,
  submitCustomInput,
  validateCustomChatInput,
} from "./shift-chat.ts";
import { buildSampleDeliverable } from "./shift-samples.ts";
import { SHIFT_ROLES, type ShiftRole, getShiftQuickMeta } from "./shifts.ts";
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
  it("lists all four available roles on initial greeting and handles empty roles", () => {
    const state = createInitialChatState(SHIFT_ROLES);
    const replies = getQuickReplies(state, SHIFT_ROLES, "idle");

    expect(state.step).toBe("select_role");
    expect(replies).toHaveLength(4);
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
    expect(getIntakeProgress(state.step)).toEqual({ current: 1, total: 15 });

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
      { kind: "set_season_best", label: "まだない・分からない", value: "" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_weekly_mileage", label: "40〜60km", value: "40_to_60" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_race_timeline",
        label: "1〜3か月先（積み上げ期）",
        value: "one_to_three_months",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_sessions", label: "週2回", value: 2 },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_schedule",
        label: "週末（土・日）にロング・メインを置く",
        value: "weekend_long",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_quality_sessions",
        label: "週1回（まずは無理なく）",
        value: 1,
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_quality_mix",
        label: "時期・距離でおまかせ（ピーキングファネル）",
        value: "funnel_auto",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_fatigue", label: "疲れ気味", value: "high" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_discomfort", label: "特になし", value: "none" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_training_env", label: "ロード中心", value: "road" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_focus_challenge",
        label: "続けるリズムを作りたい",
        value: "consistency",
      },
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
    expect(getIntakeProgress(state.step)).toEqual({ current: 1, total: 7 });

    state = applyQuickReply(
      state,
      { kind: "set_tutor_subject", label: "数学", value: "math" },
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
    state = applyQuickReply(
      state,
      {
        kind: "set_tutor_urgency",
        label: "ふだんの予習・復習",
        value: "regular",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_tutor_level",
        label: "授業は聞いたけど曖昧",
        value: "shaky",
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
    expect(getIntakeProgress(state.step)).toEqual({ current: 1, total: 9 });

    state = applyQuickReply(
      state,
      {
        kind: "set_auto_domain",
        label: "開発・AIツール連携",
        value: "dev_mcp",
      },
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
        label: "プログラムや自作ツールを一部使っている",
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
    state = applyQuickReply(
      state,
      {
        kind: "set_auto_frequency",
        label: "週に数回（30分〜2時間）",
        value: "weekly",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_auto_risk",
        label: "チーム内・自分だけのメモ",
        value: "internal_only",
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

  it("completes life-counselor 6-step flow, hides push tone when exhausted, and adjusts safely", () => {
    let state = createInitialChatState(SHIFT_ROLES);
    state = applyQuickReply(
      state,
      {
        kind: "select_role",
        label: "相談役のたっちゃん",
        roleId: "life-counselor",
      },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeProgress(state.step)).toEqual({ current: 1, total: 7 });

    state = applyQuickReply(
      state,
      { kind: "set_life_topic", label: "疲れ・燃え尽き", value: "burnout" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_life_load",
        label: "かなり疲れていて、限界に近い",
        value: "exhausted",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_life_energy",
        label: "睡眠や食欲など生活の土台が崩れ始めている",
        value: "foundation_slipping",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_life_worry",
        label: "気力が湧かない",
        value: "気力が湧かず、好きだったことにも手が伸びない",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_life_goal",
        label: "頭の中を整理したい",
        value: "organize_thoughts",
      },
      SHIFT_ROLES,
    ).state;

    const toneReplies = getQuickReplies(state, SHIFT_ROLES, "idle");
    expect(
      toneReplies.some(
        (r) => r.kind === "set_life_tone" && r.value === "encouraging_push",
      ),
    ).toBe(false);

    // Guard blocks direct encouraging_push dispatch during high distress
    expect(
      applyQuickReply(
        state,
        {
          kind: "set_life_tone",
          label: "少し背中を押してほしい",
          value: "encouraging_push",
        },
        SHIFT_ROLES,
      ).state,
    ).toBe(state);

    state = applyQuickReply(
      state,
      {
        kind: "set_life_tone",
        label: "温かく整理してほしい",
        value: "balanced_organize",
      },
      SHIFT_ROLES,
    ).state;
    const noteReplies = getQuickReplies(state, SHIFT_ROLES, "idle");
    expect(
      noteReplies.some(
        (r) =>
          r.kind === "set_life_note" &&
          r.value === "少し前向きに考え始めている",
      ),
    ).toBe(false);
    const gen = applyQuickReply(
      state,
      { kind: "set_life_note", label: "特になし", value: "" },
      SHIFT_ROLES,
    );
    expect(gen.effect.kind).toBe("generate");
    if (
      gen.effect.kind !== "generate" ||
      gen.effect.payload.kind !== "life-counselor"
    ) {
      throw new Error("expected life-counselor generate effect");
    }

    const delivered = completeGeneration(gen.state, {
      roleId: "life-counselor",
      request: gen.effect.payload.request,
      response: {
        note: buildRuleBasedLifeCounselorNote(gen.effect.payload.request),
        mode: "rule_based",
        generatedAt: "2026-12-28T12:00:00.000Z",
      },
    });
    const gentler = applyQuickReply(
      delivered,
      { kind: "adjust_deliverable", label: "もっと優しく受け止める" },
      SHIFT_ROLES,
    );
    expect(gentler.effect.kind).toBe("generate");
    if (
      gentler.effect.kind === "generate" &&
      gentler.effect.payload.kind === "life-counselor"
    ) {
      expect(gentler.effect.payload.request.tone).toBe("gentle_empathy");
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
      {
        kind: "set_tutor_urgency",
        label: "ふだんの予習・復習",
        value: "regular",
      },
      SHIFT_ROLES,
    ).state;
    atGen = applyQuickReply(
      atGen,
      {
        kind: "set_tutor_level",
        label: "授業は聞いたけど曖昧",
        value: "shaky",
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
    ).toBe("ask_tutor_subject");
    expect(
      applyQuickReply(
        errored,
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
        SHIFT_ROLES,
      ).state.step,
    ).toBe("select_role");
  });

  it("starts without redundant greeting bubble when roles exist and uses Tatsuki's calm tone on empty/role entries", () => {
    const initial = createInitialChatState(SHIFT_ROLES);
    expect(initial.messages).toEqual([]);

    const empty = createInitialChatState([]);
    const emptyMsg = empty.messages[0];
    expect(emptyMsg?.kind).toBe("text");
    if (emptyMsg?.kind === "text") {
      expect(emptyMsg.text).toContain("こんにちは、たっちゃんです。");
      expect(emptyMsg.text).not.toContain("やあ");
    }

    for (const role of SHIFT_ROLES) {
      const next = applyQuickReply(
        initial,
        { kind: "select_role", label: role.title, roleId: role.id },
        SHIFT_ROLES,
      ).state;
      const greeting = next.messages.at(-1);
      expect(greeting?.kind).toBe("text");
      if (greeting?.kind === "text") {
        expect(greeting.text).not.toContain("了解！");
        expect(greeting.text).not.toContain("やあ");
      }
    }
  });

  it("derives concise intake summary chips only for answered steps prior to current step", () => {
    const initial = createInitialChatState(SHIFT_ROLES);
    expect(getIntakeSummaryChips(initial)).toEqual([]);

    let state = applyQuickReply(
      initial,
      {
        kind: "select_role",
        label: "陸上コーチのたっちゃん",
        roleId: "running-coach",
      },
      SHIFT_ROLES,
    ).state;
    expect(getIntakeSummaryChips(state)).toEqual([]);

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
      {
        kind: "set_level",
        label: "とても長い走力メモをここにテストとして入力するケース",
        value: "とても長い走力メモをここにテストとして入力するケース",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_season_best", label: "まだない・分からない", value: "" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_weekly_mileage", label: "20〜40km", value: "20_to_40" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_race_timeline",
        label: "予定なし（習慣・基礎づくり）",
        value: "none",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_sessions", label: "週4回", value: 4 },
      SHIFT_ROLES,
    ).state;

    const chips = getIntakeSummaryChips(state);
    expect(chips.map((c) => c.step)).toEqual([
      "ask_category",
      "ask_distance",
      "ask_level",
      "ask_season_best",
      "ask_weekly_mileage",
      "ask_race_timeline",
      "ask_sessions",
    ]);
    expect(chips[0]?.label).toBe("市民ランナー");
    expect(chips[1]?.label).toBe("10km");
    expect(chips[2]?.label.length).toBeLessThanOrEqual(15);
    expect(chips[2]?.label.endsWith("…")).toBe(true);
    expect(chips[6]?.label).toBe("週4回");
  });

  it("returns 3 calm staged status phrases starting with getGeneratingStatusText", () => {
    for (const role of SHIFT_ROLES) {
      const phases = getGeneratingStatusPhases(role.id);
      expect(phases).toHaveLength(3);
      expect(phases[0]).toBe(getGeneratingStatusText(role.id));
      for (const line of phases) {
        expect(line).not.toContain("！");
        expect(line).not.toContain("%");
      }
    }
  });

  it("resolves valid single ?role= deep links, ignores invalid/duplicate values, and preserves other query params", () => {
    expect(
      resolveInitialRoleFromSearch("?role=running-coach", SHIFT_ROLES),
    ).toBe("running-coach");
    expect(
      resolveInitialRoleFromSearch(
        "?utm_source=x&role=automation-engineer",
        SHIFT_ROLES,
      ),
    ).toBe("automation-engineer");
    expect(
      resolveInitialRoleFromSearch("?role=unknown", SHIFT_ROLES),
    ).toBeNull();
    expect(resolveInitialRoleFromSearch("?role=", SHIFT_ROLES)).toBeNull();
    expect(
      resolveInitialRoleFromSearch(
        "?role=running-coach&role=whyly-tutor",
        SHIFT_ROLES,
      ),
    ).toBeNull();
    expect(
      resolveInitialRoleFromSearch("?role=__proto__", SHIFT_ROLES),
    ).toBeNull();
    expect(
      resolveInitialRoleFromSearch("?role=toString", SHIFT_ROLES),
    ).toBeNull();
    expect(
      resolveInitialRoleFromSearch("?role=constructor", SHIFT_ROLES),
    ).toBeNull();
    expect(resolveInitialRoleFromSearch("?role=running-coach", [])).toBeNull();
    expect(resolveInitialRoleFromSearch("", SHIFT_ROLES)).toBeNull();

    expect(
      buildUrlWithRole("/", "?utm_source=x", "#top", "running-coach"),
    ).toBe("/?utm_source=x&role=running-coach#top");
    expect(
      buildUrlWithRole("/", "?utm_source=x&role=running-coach", "#top", null),
    ).toBe("/?utm_source=x#top");
    expect(buildUrlWithRole("/", "?flag&utm_term=a%20b", "#top", null)).toBe(
      "/?flag&utm_term=a%20b#top",
    );

    const deepLinked = createInitialChatState(SHIFT_ROLES, "whyly-tutor");
    expect(deepLinked.step).toBe("ask_tutor_subject");
    expect(deepLinked.selectedRoleId).toBe("whyly-tutor");

    const comingSoonRoles: readonly ShiftRole[] = SHIFT_ROLES.map((r) =>
      r.id === "whyly-tutor" ? { ...r, status: "coming_soon" } : r,
    );
    const comingSoonState = createInitialChatState(
      comingSoonRoles,
      "whyly-tutor",
    );
    expect(comingSoonState.step).toBe("coming_soon");
  });

  it("jumps directly back to an earlier answered intake step without touching prior messages", () => {
    let state = createInitialChatState(SHIFT_ROLES, "running-coach");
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
      { kind: "set_level", label: "10km 50〜55分", value: "10km 50〜55分" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_season_best", label: "まだない・分からない", value: "" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_weekly_mileage", label: "20〜40km", value: "20_to_40" },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_race_timeline",
        label: "予定なし（習慣・基礎づくり）",
        value: "none",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      { kind: "set_sessions", label: "週4回", value: 4 },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_schedule",
        label: "週末（土・日）にロング・メインを置く",
        value: "weekend_long",
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_quality_sessions",
        label: "週2回（速め＋遅め/ロング）",
        value: 2,
      },
      SHIFT_ROLES,
    ).state;
    state = applyQuickReply(
      state,
      {
        kind: "set_quality_mix",
        label: "時期・距離でおまかせ（ピーキングファネル）",
        value: "funnel_auto",
      },
      SHIFT_ROLES,
    ).state;
    expect(state.step).toBe("ask_fatigue");

    // Jumping to same or future step is a safe no-op.
    expect(jumpToIntakeStep(state, "ask_fatigue")).toBe(state);
    expect(jumpToIntakeStep(state, "ask_note")).toBe(state);
    expect(jumpToIntakeStep(state, "ask_tutor_grade")).toBe(state);

    // Jump straight from Q6 (ask_fatigue) back to Q2 (ask_distance).
    const jumped = jumpToIntakeStep(state, "ask_distance");
    expect(jumped.step).toBe("ask_distance");
    expect(jumped.isCustomInputOpen).toBe(false);
    expect(getIntakeSummaryChips(jumped)).toEqual([
      { step: "ask_category", label: "市民ランナー" },
    ]);
    expect(jumped.messages.at(-2)?.sender).toBe("user");
    expect(jumped.messages.at(-2)).toMatchObject({ text: "市民ランナー" });
  });

  it("shows a sample deliverable with zero adjustment/follow-up, and returns restart CTA", () => {
    const initial = createInitialChatState(SHIFT_ROLES);
    const sample = buildSampleDeliverable("running-coach");
    expect(sample.isSample).toBe(true);
    expect(sample.roleId).toBe("running-coach");
    expect(getShiftQuickMeta("running-coach").questionCount).toBe(15);
    expect(getShiftQuickMeta("automation-engineer").questionCount).toBe(9);

    const previewed = showSampleDeliverable(initial, sample);
    expect(previewed.step).toBe("delivered");
    expect(previewed.selectedRoleId).toBe("running-coach");
    expect(previewed.pendingEffect).toBeNull();

    const replies = getQuickReplies(previewed, SHIFT_ROLES, "idle");
    expect(replies.some((r) => r.kind === "adjust_deliverable")).toBe(false);
    expect(replies.some((r) => r.kind === "followup_deliverable")).toBe(false);
    expect(replies.some((r) => r.kind === "restart_role")).toBe(true);
    expect(replies.some((r) => r.kind === "back_to_roles")).toBe(true);
    const sampleSwitches = replies.filter((r) => r.kind === "preview_sample");
    expect(sampleSwitches).toHaveLength(3);
    expect(sampleSwitches.some((r) => r.roleId === "running-coach")).toBe(
      false,
    );
    const firstSwitch = sampleSwitches[0];
    if (firstSwitch) {
      const switched = applyQuickReply(previewed, firstSwitch, SHIFT_ROLES);
      expect(switched.effect).toEqual({
        kind: "preview_sample",
        roleId: firstSwitch.roleId,
      });
      const replaced = showSampleDeliverable(
        previewed,
        buildSampleDeliverable(firstSwitch.roleId),
      );
      expect(
        replaced.messages.filter((m) => m.kind === "deliverable"),
      ).toHaveLength(1);
      expect(replaced.selectedRoleId).toBe(firstSwitch.roleId);
    }

    const restartBtn = replies.find((r) => r.kind === "restart_role");
    expect(restartBtn?.label).toBe("この役割で自分用に相談する");
    if (restartBtn) {
      const restarted = applyQuickReply(previewed, restartBtn, SHIFT_ROLES);
      expect(restarted.state.messages.at(-2)).toMatchObject({
        sender: "user",
        text: "この役割で自分用に相談する",
      });
    }
  });

  it("offers one-tap follow-up options per shift, avoids duplicates, respects max length, and hides them on high distress", () => {
    let state = createInitialChatState(SHIFT_ROLES, "running-coach");
    state = {
      ...state,
      step: "generating",
      pendingEffect: {
        kind: "running-coach",
        request: { ...DEFAULT_RUNNING_COACH_REQUEST, note: "🏃".repeat(145) },
      },
    };
    state = completeGeneration(state, {
      roleId: "running-coach",
      request: { ...DEFAULT_RUNNING_COACH_REQUEST, note: "🏃".repeat(145) },
      response: {
        plan: buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST),
        mode: "rule_based",
        generatedAt: "2026-12-29T00:00:00.000Z",
      },
    });

    const replies = getQuickReplies(state, SHIFT_ROLES, "idle");
    const followup = replies.find((r) => r.kind === "followup_deliverable");
    expect(followup).toBeDefined();
    if (!followup || followup.kind !== "followup_deliverable") return;

    const transition = applyQuickReply(state, followup, SHIFT_ROLES);
    expect(transition.effect.kind).toBe("generate");
    if (transition.effect.kind === "generate") {
      expect(transition.effect.payload.kind).toBe("running-coach");
      expect(transition.effect.payload.request.note.length).toBeLessThanOrEqual(
        300,
      );
      const afterSecond = completeGeneration(transition.state, {
        roleId: "running-coach",
        request: transition.effect.payload
          .request as typeof DEFAULT_RUNNING_COACH_REQUEST,
        response: {
          plan: buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:01:00.000Z",
        },
      });
      const secondReplies = getQuickReplies(afterSecond, SHIFT_ROLES, "idle");
      expect(
        secondReplies.some(
          (r) =>
            r.kind === "followup_deliverable" &&
            r.followupId === followup.followupId,
        ),
      ).toBe(false);
    }

    // High-distress life-counselor must hide follow-up options completely.
    const distressedReq = {
      topic: "burnout" as const,
      emotionalLoad: "exhausted" as const,
      currentWorry: "限界に近い",
      goal: "just_listen" as const,
      tone: "gentle_empathy" as const,
      note: "",
    };
    const distressedState = completeGeneration(
      {
        ...createInitialChatState(SHIFT_ROLES, "life-counselor"),
        step: "generating",
        pendingEffect: { kind: "life-counselor", request: distressedReq },
      },
      {
        roleId: "life-counselor",
        request: distressedReq,
        response: {
          note: buildRuleBasedLifeCounselorNote(distressedReq),
          mode: "rule_based",
          generatedAt: "2026-12-29T00:00:00.000Z",
        },
      },
    );
    const distressedReplies = getQuickReplies(
      distressedState,
      SHIFT_ROLES,
      "idle",
    );
    expect(
      distressedReplies.some((r) => r.kind === "followup_deliverable"),
    ).toBe(false);
  });

  it("supports quick vs detailed intakeDepth and mid-intake switching without dead ends", () => {
    expect(getIntakeQuestionCounts("running-coach")).toEqual({
      quick: 6,
      detailed: 15,
    });
    expect(getIntakeQuestionCounts("whyly-tutor")).toEqual({
      quick: 4,
      detailed: 7,
    });
    expect(getIntakeQuestionCounts("automation-engineer")).toEqual({
      quick: 5,
      detailed: 9,
    });
    expect(getIntakeQuestionCounts("life-counselor")).toEqual({
      quick: 4,
      detailed: 7,
    });

    let state = createInitialChatState(SHIFT_ROLES, "running-coach");
    state = setIntakeDepth(state, "quick");
    expect(getIntakeProgress(state.step, state.intakeDepth)).toEqual({
      current: 1,
      total: 6,
    });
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
    expect(state.step).toBe("ask_sessions");
    state = applyQuickReply(
      state,
      { kind: "set_sessions", label: "週4回", value: 4 },
      SHIFT_ROLES,
    ).state;
    expect(state.step).toBe("ask_fatigue");
    state = applyQuickReply(
      state,
      { kind: "set_fatigue", label: "余裕あり", value: "low" },
      SHIFT_ROLES,
    ).state;
    expect(state.step).toBe("ask_note");

    // Switching from detailed-only step (ask_season_best) to quick advances to ask_sessions.
    let detailed = createInitialChatState(SHIFT_ROLES, "running-coach");
    detailed = applyQuickReply(
      detailed,
      { kind: "set_category", label: "市民ランナー", value: "citizen" },
      SHIFT_ROLES,
    ).state;
    detailed = applyQuickReply(
      detailed,
      { kind: "set_distance", label: "10km", value: "10km" },
      SHIFT_ROLES,
    ).state;
    detailed = applyQuickReply(
      detailed,
      { kind: "set_level", label: "50分", value: "10km 50分" },
      SHIFT_ROLES,
    ).state;
    expect(detailed.step).toBe("ask_season_best");
    const switched = setIntakeDepth(detailed, "quick");
    expect(switched.step).toBe("ask_sessions");
    expect(getIntakeProgress(switched.step, switched.intakeDepth)).toEqual({
      current: 4,
      total: 6,
    });
  });

  it("builds redo transitions for all feedback reasons and guards invalid states", () => {
    const deliverable = {
      roleId: "running-coach" as const,
      request: DEFAULT_RUNNING_COACH_REQUEST,
      response: {
        plan: buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST),
        mode: "rule_based" as const,
        generatedAt: "2026-12-29T00:00:00.000Z",
      },
    };
    const delivered = completeGeneration(
      {
        ...createInitialChatState(SHIFT_ROLES, "running-coach"),
        step: "generating",
        pendingEffect: {
          kind: "running-coach",
          request: DEFAULT_RUNNING_COACH_REQUEST,
        },
      },
      deliverable,
    );

    const tooHard = buildRedoWithReasonTransition(
      delivered,
      deliverable,
      "too_hard",
    );
    expect(tooHard?.effect.kind).toBe("generate");
    if (
      tooHard?.effect.kind === "generate" &&
      tooHard.effect.payload.kind === "running-coach"
    ) {
      expect(tooHard.effect.payload.request.fatigueLevel).toBe("high");
      expect(tooHard.effect.payload.request.note).toContain("1段階下げて");
    }

    const tooLong = buildRedoWithReasonTransition(
      delivered,
      deliverable,
      "too_long",
    );
    expect(tooLong?.state.step).toBe("generating");

    expect(
      buildRedoWithReasonTransition(
        delivered,
        { ...deliverable, isSample: true },
        "too_long",
      ),
    ).toBeNull();
    expect(
      buildRedoWithReasonTransition(
        delivered,
        { ...deliverable, restoredFromHistory: true },
        "too_long",
      ),
    ).toBeNull();
  });
});
