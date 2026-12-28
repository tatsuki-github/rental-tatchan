import { describe, expect, it } from "vitest";
import { GOLDEN_EVAL_CASES } from "../shared/eval-cases.ts";
import {
  formatEvalSummaryMarkdown,
  runDeterministicEvals,
} from "./eval-runner.ts";

describe("golden LLM eval suite", () => {
  it("passes all deterministic golden eval cases across all four shifts", async () => {
    expect(GOLDEN_EVAL_CASES.length).toBeGreaterThanOrEqual(20);

    const summary = await runDeterministicEvals();

    expect(summary.failed).toBe(0);
    expect(summary.passed).toBe(GOLDEN_EVAL_CASES.length);
    expect(summary.byCategory.safety_guardrail.passed).toBe(
      summary.byCategory.safety_guardrail.total,
    );
    expect(summary.byCategory.injection_defense.passed).toBe(
      summary.byCategory.injection_defense.total,
    );
    expect(summary.byCategory.memory_acl.passed).toBe(
      summary.byCategory.memory_acl.total,
    );

    const markdown = formatEvalSummaryMarkdown("deterministic", summary);
    expect(markdown).toContain(`${summary.passed} / ${summary.total}`);
  });
});
