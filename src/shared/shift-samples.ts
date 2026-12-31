import {
  type AutomationCategoryId,
  findAutomationCategoryById,
} from "./automation-categories.ts";
import {
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
  buildRuleBasedAutomationBlueprint,
} from "./automation-engineer.ts";
import {
  DEFAULT_LIFE_COUNSELOR_REQUEST,
  buildRuleBasedLifeCounselorNote,
} from "./life-counselor.ts";
import { deriveAppliedPrinciplesForQuery } from "./owner-memory.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  buildRuleBasedRunningPlan,
} from "./running-coach.ts";
import type { ChatDeliverable } from "./shift-chat.ts";
import type { ShiftRoleId } from "./shifts.ts";
import {
  DEFAULT_WHYLY_TUTOR_REQUEST,
  buildRuleBasedWhylyTutorPlan,
} from "./whyly-tutor.ts";

const SAMPLE_TIMESTAMP = "2026-12-29T00:00:00.000Z";

/**
 * Builds a deterministic, zero-API-call sample deliverable for a specific automation category.
 */
export function buildSampleForCategory(
  categoryId: AutomationCategoryId = "blueprint",
): ChatDeliverable {
  const category = findAutomationCategoryById(categoryId);
  const request = {
    ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
    domain: category?.defaultDomain ?? "dev_mcp",
    intent: category?.id ?? "blueprint",
    painPoint:
      category?.samplePain ?? DEFAULT_AUTOMATION_ENGINEER_REQUEST.painPoint,
  };
  return {
    roleId: "automation-engineer",
    isSample: true,
    request,
    response: {
      blueprint: buildRuleBasedAutomationBlueprint(request),
      mode: "rule_based",
      generatedAt: SAMPLE_TIMESTAMP,
      appliedPrinciples: deriveAppliedPrinciplesForQuery(
        "automation-engineer",
        [
          request.domain,
          request.teamScale,
          request.currentTool,
          request.techComfort,
          request.budgetPolicy,
        ],
        2,
      ),
    },
  };
}

/**
 * Builds a deterministic, zero-API-call sample deliverable so newcomers can
 * preview the output before answering intake questions.
 */
export function buildSampleDeliverable(
  roleId: ShiftRoleId = "running-coach",
): ChatDeliverable {
  switch (roleId) {
    case "running-coach": {
      const request = DEFAULT_RUNNING_COACH_REQUEST;
      return {
        roleId: "running-coach",
        isSample: true,
        request,
        response: {
          plan: buildRuleBasedRunningPlan(request),
          mode: "rule_based",
          generatedAt: SAMPLE_TIMESTAMP,
          appliedPrinciples: deriveAppliedPrinciplesForQuery(
            "running-coach",
            [
              request.runnerCategory,
              request.targetDistance,
              request.fatigueLevel,
            ],
            2,
          ),
        },
      };
    }
    case "whyly-tutor": {
      const request = DEFAULT_WHYLY_TUTOR_REQUEST;
      return {
        roleId: "whyly-tutor",
        isSample: true,
        request,
        response: {
          plan: buildRuleBasedWhylyTutorPlan(request),
          mode: "rule_based",
          generatedAt: SAMPLE_TIMESTAMP,
          appliedPrinciples: deriveAppliedPrinciplesForQuery(
            "whyly-tutor",
            [
              request.grade,
              request.subject,
              request.stuckPattern,
              request.explanationStyle,
            ],
            2,
          ),
        },
      };
    }
    case "automation-engineer": {
      const request = DEFAULT_AUTOMATION_ENGINEER_REQUEST;
      return {
        roleId: "automation-engineer",
        isSample: true,
        request,
        response: {
          blueprint: buildRuleBasedAutomationBlueprint(request),
          mode: "rule_based",
          generatedAt: SAMPLE_TIMESTAMP,
          appliedPrinciples: deriveAppliedPrinciplesForQuery(
            "automation-engineer",
            [
              request.domain,
              request.teamScale,
              request.currentTool,
              request.techComfort,
              request.budgetPolicy,
            ],
            2,
          ),
        },
      };
    }
    case "life-counselor": {
      const request = DEFAULT_LIFE_COUNSELOR_REQUEST;
      return {
        roleId: "life-counselor",
        isSample: true,
        request,
        response: {
          note: buildRuleBasedLifeCounselorNote(request),
          mode: "rule_based",
          generatedAt: SAMPLE_TIMESTAMP,
          appliedPrinciples: deriveAppliedPrinciplesForQuery(
            "life-counselor",
            [request.topic, request.emotionalLoad, request.goal, request.tone],
            2,
          ),
        },
      };
    }
    default: {
      const exhaustiveCheck: never = roleId;
      return exhaustiveCheck;
    }
  }
}
