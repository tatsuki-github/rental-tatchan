import { describe, expect, it } from "vitest";
import {
  AUTOMATION_CATEGORIES,
  buildUrlWithCategory,
  resolveAutomationCategoryIdFromParam,
} from "./automation-categories.ts";
import {
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
  buildRuleBasedAutomationBlueprint,
} from "./automation-engineer.ts";
import { buildCategoryShareText, buildCategoryShareUrl } from "./share.ts";
import {
  applyQuickReply,
  createInitialChatState,
  getIntakeProgress,
  getIntakeQuestionCounts,
  startAutomationCategory,
} from "./shift-chat.ts";
import { getCategoryOgpMeta } from "./shift-ogp.ts";
import { buildSampleForCategory } from "./shift-samples.ts";
import { SHIFT_ROLES } from "./shifts.ts";

describe("automation 4-category focus", () => {
  it("exposes exactly 4 honest, deliverable-based categories", () => {
    expect(AUTOMATION_CATEGORIES.map((c) => c.id)).toEqual([
      "blueprint",
      "prompt",
      "workflow",
      "idea",
    ]);
    expect(resolveAutomationCategoryIdFromParam("blueprint")).toBe("blueprint");
    expect(resolveAutomationCategoryIdFromParam(" PROMPT ")).toBe("prompt");
    expect(resolveAutomationCategoryIdFromParam("running-coach")).toBeNull();
    expect(resolveAutomationCategoryIdFromParam(null)).toBeNull();
  });

  it("builds category deep links, OGP meta, and public-safe share copy", () => {
    expect(buildUrlWithCategory("/", "?role=running-coach", "", "prompt")).toBe(
      "/?category=prompt",
    );
    expect(
      buildCategoryShareUrl("blueprint", "https://rental.tatchan.app"),
    ).toBe("https://rental.tatchan.app/?category=blueprint");
    const ogp = getCategoryOgpMeta("workflow", "https://rental.tatchan.app");
    expect(ogp.title).toContain("ラクする手順を調べる");
    expect(ogp.url).toBe("https://rental.tatchan.app/?category=workflow");
    expect(buildCategoryShareText("idea")).toContain("#レンタルたっちゃん");
  });

  it("completes a 4-question quick flow straight from a category card", () => {
    let state = startAutomationCategory(
      createInitialChatState(SHIFT_ROLES),
      "prompt",
    );
    expect(state.step).toBe("ask_auto_pain");
    expect(
      getIntakeQuestionCounts(state.selectedRoleId, state.selectedCategoryId),
    ).toEqual({
      quick: 4,
      detailed: 8,
    });
    expect(
      getIntakeProgress(
        state.step,
        state.intakeDepth,
        state.selectedCategoryId,
      ),
    ).toEqual({
      current: 1,
      total: 4,
    });

    state = applyQuickReply(
      state,
      {
        kind: "set_auto_pain",
        label: "メモからお知らせ・議事録の下書き",
        value: "箇条書きメモから読みやすいお知らせ・議事録を作るプロンプト",
      },
      SHIFT_ROLES,
    ).state;
    expect(state.step).toBe("ask_auto_tool");

    state = applyQuickReply(
      state,
      {
        kind: "set_auto_tool",
        label: "紙・LINE・口頭連絡が中心",
        value: "paper_chat",
      },
      SHIFT_ROLES,
    ).state;
    expect(state.step).toBe("ask_auto_budget");

    state = applyQuickReply(
      state,
      {
        kind: "set_auto_budget",
        label: "まずは無料枠だけで始めたい",
        value: "free_first",
      },
      SHIFT_ROLES,
    ).state;
    expect(state.step).toBe("ask_auto_note");

    const finalTransition = applyQuickReply(
      state,
      { kind: "set_auto_note", label: "特になし（おまかせ）", value: "" },
      SHIFT_ROLES,
    );
    expect(finalTransition.effect.kind).toBe("generate");
    if (
      finalTransition.effect.kind === "generate" &&
      finalTransition.effect.payload.kind === "automation-engineer"
    ) {
      expect(finalTransition.effect.payload.request.intent).toBe("prompt");
    }
  });

  it("tailors rule-based deliverables and samples for each intent", () => {
    const promptBp = buildRuleBasedAutomationBlueprint({
      ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      intent: "prompt",
      painPoint: "議事録を短く整える",
    });
    expect(promptBp.starterPrompt).toContain("# 役割");

    const blueprintBp = buildRuleBasedAutomationBlueprint({
      ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      intent: "blueprint",
      painPoint: "ポートフォリオサイト",
    });
    expect(blueprintBp.headline).toContain("最小1機能");

    const ideaBp = buildRuleBasedAutomationBlueprint({
      ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      intent: "idea",
      painPoint: "やりたい案が多すぎる",
    });
    expect(ideaBp.headline).toContain("今日15分で試す1つ");

    const sample = buildSampleForCategory("prompt");
    expect(sample.roleId).toBe("automation-engineer");
    expect(sample.isSample).toBe(true);
  });
});
