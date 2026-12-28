import { describe, expect, it } from "vitest";
import {
  type AutomationDomain,
  type AutomationEngineerRequest,
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
  MAX_AUTOMATION_NOTE_LENGTH,
  MAX_PAIN_POINT_LENGTH,
  buildAutomationPainPresets,
  buildRuleBasedAutomationBlueprint,
  buildSimplerAutomationRequest,
  formatAutomationBlueprintAsText,
  isAutomationBlueprint,
  validateAutomationEngineerRequest,
} from "./automation-engineer.ts";

const ALL_DOMAINS: readonly AutomationDomain[] = [
  "roster_comms",
  "spreadsheet_ops",
  "event_ops",
  "content_docs",
  "dev_mcp",
];

describe("automation-engineer domain", () => {
  it("validates a valid request and trims text fields", () => {
    const result = validateAutomationEngineerRequest({
      ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      painPoint: "  LINE連絡の名簿転記が大変  ",
      note: "  スマホだけで運用したい  ",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.painPoint).toBe("LINE連絡の名簿転記が大変");
      expect(result.data.note).toBe("スマホだけで運用したい");
    }
  });

  it("rejects empty painPoint, invalid enums, and overly long text", () => {
    const result = validateAutomationEngineerRequest({
      domain: "unknown",
      teamScale: "huge",
      currentTool: "fax",
      painPoint: "   ",
      techComfort: "wizard",
      budgetPolicy: "unlimited",
      note: "a".repeat(MAX_AUTOMATION_NOTE_LENGTH + 1),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThanOrEqual(6);
    }

    const longPain = validateAutomationEngineerRequest({
      ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      painPoint: "a".repeat(MAX_PAIN_POINT_LENGTH + 1),
    });
    expect(longPain.ok).toBe(false);
  });

  it("builds valid pain presets for every automation domain", () => {
    for (const domain of ALL_DOMAINS) {
      const presets = buildAutomationPainPresets(domain);
      expect(presets.length).toBeGreaterThanOrEqual(4);
      for (const preset of presets) {
        expect(preset.label.trim().length).toBeGreaterThan(0);
        expect(preset.value.trim().length).toBeGreaterThan(0);
        expect(preset.value.length).toBeLessThanOrEqual(MAX_PAIN_POINT_LENGTH);
      }
    }
  });

  it("builds a validated blueprint reflecting developer MCP stack and formats copyable text", () => {
    const input: AutomationEngineerRequest = {
      domain: "dev_mcp",
      teamScale: "solo",
      currentTool: "manual_code",
      painPoint: "定型リサーチとファイル整理を毎回手でやっている",
      techComfort: "developer",
      budgetPolicy: "free_first",
      note: "Cloudflare Workersで動かしたい",
    };

    const blueprint = buildRuleBasedAutomationBlueprint(input);
    const text = formatAutomationBlueprintAsText(input, blueprint);

    expect(isAutomationBlueprint(blueprint)).toBe(true);
    expect(blueprint.roadmap).toHaveLength(3);
    expect(
      blueprint.recommendedStack.some((item) =>
        item.tool.includes("Cloudflare"),
      ),
    ).toBe(true);
    expect(blueprint.engineerAdvice).toContain(
      "Cloudflare Workersで動かしたい",
    );
    expect(text).toContain("【レンタルたっちゃん｜仕組み化設計メモ】");
    expect(text).toContain("今日15分で試せる最初の一歩");
  });

  it("rejects malformed blueprints, duplicate tool/phase keys, and non-string note", () => {
    const valid = buildRuleBasedAutomationBlueprint(
      DEFAULT_AUTOMATION_ENGINEER_REQUEST,
    );
    expect(isAutomationBlueprint(null)).toBe(false);
    expect(isAutomationBlueprint({ ...valid, recommendedStack: [] })).toBe(
      false,
    );
    expect(
      isAutomationBlueprint({
        ...valid,
        recommendedStack: [
          { tool: "Sheets", role: "a" },
          { tool: " Sheets ", role: "b" },
        ],
      }),
    ).toBe(false);
    expect(
      isAutomationBlueprint({
        ...valid,
        roadmap: valid.roadmap.map((step) => ({ ...step, phase: "Step 1" })),
      }),
    ).toBe(false);
    expect(
      validateAutomationEngineerRequest({
        ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
        note: 42,
      }).ok,
    ).toBe(false);
    expect(validateAutomationEngineerRequest([]).ok).toBe(false);
  });

  it("simplifies request step-by-step without mutating source request", () => {
    const original: AutomationEngineerRequest = {
      ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      techComfort: "developer",
      budgetPolicy: "efficiency_first",
    };

    const step1 = buildSimplerAutomationRequest(original);
    expect(step1?.nextRequest.techComfort).toBe("ai_assisted");
    expect(original.techComfort).toBe("developer");

    const step2 = step1
      ? buildSimplerAutomationRequest(step1.nextRequest)
      : null;
    expect(step2?.nextRequest.techComfort).toBe("no_code");

    const step3 = step2
      ? buildSimplerAutomationRequest(step2.nextRequest)
      : null;
    expect(step3?.nextRequest.budgetPolicy).toBe("free_first");

    const step4 = step3
      ? buildSimplerAutomationRequest(step3.nextRequest)
      : null;
    expect(step4).toBeNull();
  });
});
