import { describe, expect, it } from "vitest";
import {
  type TelemetryLogRecord,
  buildImprovementReport,
  formatImprovementReportMarkdown,
  parseTelemetryLogs,
} from "./telemetry-report.ts";

describe("telemetry-report aggregator", () => {
  it("parses JSONL, plain JSON arrays, and wrapped Cloudflare log entries while skipping noise", () => {
    const raw = [
      "non-json banner line",
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          schemaVersion: 1,
          event: "role_selected",
          sessionId: "550e8400-e29b-41d4-a716-446655440000",
          roleId: "running-coach",
        },
      }),
      JSON.stringify({
        logs: [
          {
            message: [
              JSON.stringify({
                event: "shift_generation_completed",
                roleId: "running-coach",
                mode: "ai",
                latencyMs: 1200,
              }),
            ],
          },
        ],
      }),
    ].join("\n");

    const parsed = parseTelemetryLogs(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.event).toBe("role_selected");
    expect(parsed[1]?.event).toBe("shift_generation_completed");
  });

  it("computes per-role metrics, step friction, and prioritized improvement recommendations", () => {
    const records: readonly TelemetryLogRecord[] = [
      {
        event: "role_selected",
        roleId: "whyly-tutor",
      },
      {
        event: "custom_input_opened",
        roleId: "whyly-tutor",
        step: "ask_tutor_topic",
      },
      {
        event: "custom_input_opened",
        roleId: "whyly-tutor",
        step: "ask_tutor_topic",
      },
      {
        event: "step_back",
        roleId: "whyly-tutor",
        step: "ask_tutor_stuck",
      },
      {
        event: "shift_generation_completed",
        roleId: "whyly-tutor",
        mode: "rule_based",
        latencyMs: 100,
      },
      {
        event: "shift_generation_completed",
        roleId: "whyly-tutor",
        mode: "ai",
        latencyMs: 1500,
      },
      {
        event: "gemini_fallback",
        roleId: "whyly-tutor",
        reason: "timeout",
      },
      {
        event: "deliverable_copied",
        roleId: "whyly-tutor",
        mode: "ai",
      },
      {
        event: "deliverable_adjusted",
        roleId: "whyly-tutor",
      },
      {
        event: "feedback_submitted",
        roleId: "whyly-tutor",
        mode: "ai",
        rating: "needs_work",
        reason: "too_hard",
      },
      {
        event: "feedback_submitted",
        roleId: "whyly-tutor",
        mode: "ai",
        rating: "needs_work",
        reason: "too_hard",
      },
      {
        event: "feedback_submitted",
        roleId: "whyly-tutor",
        mode: "ai",
        rating: "helpful",
      },
      {
        event: "session_reset",
        roleId: "whyly-tutor",
        step: "ask_tutor_topic",
      },
    ];

    const report = buildImprovementReport(records);
    const tutor = report.byRole["whyly-tutor"];

    expect(report.totalEvents).toBe(records.length);
    expect(tutor.selected).toBe(1);
    expect(tutor.generations).toBe(2);
    expect(tutor.aiGenerations).toBe(1);
    expect(tutor.ruleBasedGenerations).toBe(1);
    expect(tutor.fallbackCount).toBe(1);
    expect(tutor.fallbackRate).toBeCloseTo(0.5);
    expect(tutor.avgLatencyMs).toBe(800);
    expect(tutor.p95LatencyMs).toBe(1500);
    expect(tutor.copied).toBe(1);
    expect(tutor.adjusted).toBe(1);
    expect(tutor.helpfulCount).toBe(1);
    expect(tutor.needsWorkCount).toBe(2);
    expect(tutor.helpfulRate).toBeCloseTo(1 / 3);
    expect(tutor.topReasons[0]).toEqual({ reason: "too_hard", count: 2 });

    expect(report.recommendations.length).toBeGreaterThanOrEqual(2);
    const md = formatImprovementReportMarkdown(report);
    expect(md).toContain("ログドリブン改善レポート");
    expect(md).toContain("whyly-tutor");
    expect(md).toContain("too_hard");
    expect(md).toContain("ask_tutor_topic");
  });

  it("handles empty logs cleanly", () => {
    const report = buildImprovementReport([]);
    const md = formatImprovementReportMarkdown(report);

    expect(report.totalEvents).toBe(0);
    expect(report.byRole["running-coach"].fallbackRate).toBeNull();
    expect(report.recommendations).toEqual([]);
    expect(md).toContain("イベント件数: 0");
    expect(md).toContain("高負荷検知件数 (life-counselor): 0");
  });

  it("blocks smuggled server events, rejects invalid step/reason values, and parses pretty JSON", () => {
    const raw = [
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          event: "worker_unhandled_error",
          roleId: "running-coach",
        },
      }),
      JSON.stringify({
        event: "custom_input_opened",
        roleId: "running-coach",
        step: "__proto__|evil\n# injected",
      }),
      JSON.stringify({
        event: "feedback_submitted",
        roleId: "running-coach",
        rating: "needs_work",
        reason: "| x |\ninjected",
      }),
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "ai",
        latencyMs: -50,
      }),
    ].join("\n");

    const parsed = parseTelemetryLogs(raw);
    expect(parsed).toHaveLength(3);
    expect(
      parsed.find((r) => r.event === "worker_unhandled_error"),
    ).toBeUndefined();
    expect(
      parsed.find((r) => r.event === "custom_input_opened")?.step,
    ).toBeUndefined();
    expect(
      parsed.find((r) => r.event === "feedback_submitted")?.reason,
    ).toBeUndefined();
    expect(
      parsed.find((r) => r.event === "shift_generation_completed")?.latencyMs,
    ).toBeUndefined();

    const prettySingle = JSON.stringify(
      {
        event: "shift_generation_completed",
        roleId: "life-counselor",
        mode: "rule_based",
        latencyMs: 120,
        highDistress: true,
      },
      null,
      2,
    );
    const prettyParsed = parseTelemetryLogs(prettySingle);
    expect(prettyParsed).toHaveLength(1);
    const report = buildImprovementReport(prettyParsed);
    const md = formatImprovementReportMarkdown(report);
    expect(md).toContain("高負荷検知件数 (life-counselor): 1");
    expect(md).toContain("[セーフティ確認]");
    expect(md).not.toContain("# injected");
  });

  it("attributes fallback reasons per role instead of globally and counts custom_input_submitted", () => {
    const records: readonly TelemetryLogRecord[] = [
      {
        event: "gemini_fallback",
        roleId: "whyly-tutor",
        reason: "timeout",
      },
      {
        event: "gemini_fallback",
        roleId: "whyly-tutor",
        reason: "timeout",
      },
      {
        event: "gemini_fallback",
        roleId: "whyly-tutor",
        reason: "timeout",
      },
      {
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "rule_based",
        latencyMs: 10,
      },
      {
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "ai",
        latencyMs: 200,
      },
      {
        event: "gemini_fallback",
        roleId: "running-coach",
        reason: "schema_mismatch",
      },
      {
        event: "custom_input_submitted",
        roleId: "running-coach",
        step: "ask_level",
      },
    ];

    const report = buildImprovementReport(records);
    const runningRec = report.recommendations.find((rec) =>
      rec.includes("running-coach のフォールバック率"),
    );
    expect(runningRec).toContain("schema_mismatch");
    expect(runningRec).not.toContain("timeout");
    expect(report.stepFriction[0]).toMatchObject({
      step: "ask_level",
      customInputSubmitted: 1,
    });
  });

  it("parses valid retrieval diagnostic fields and strips invalid strategy or non-integer dropped counts", () => {
    const raw = [
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "ai",
        latencyMs: 300,
        contextVersion: "mem-v1",
        retrievalStrategy: "static_memory",
        retrievalLatencyMs: 1,
        droppedForBudgetCount: 2,
      }),
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "ai",
        latencyMs: 310,
        contextVersion: "bad version!",
        retrievalStrategy: "unknown_strategy",
        retrievalLatencyMs: -1,
        droppedForBudgetCount: 1.5,
      }),
    ].join("\n");

    const parsed = parseTelemetryLogs(raw);
    expect(parsed[0]).toMatchObject({
      contextVersion: "mem-v1",
      retrievalStrategy: "static_memory",
      retrievalLatencyMs: 1,
      droppedForBudgetCount: 2,
    });
    expect(parsed[1]?.contextVersion).toBeUndefined();
    expect(parsed[1]?.retrievalStrategy).toBeUndefined();
    expect(parsed[1]?.retrievalLatencyMs).toBeUndefined();
    expect(parsed[1]?.droppedForBudgetCount).toBeUndefined();
  });

  it("ignores __proto__ roleId safely even when buildImprovementReport is called directly", () => {
    const report = buildImprovementReport([
      {
        event: "role_selected",
        roleId: "__proto__" as never,
      },
    ]);
    expect(report.totalEvents).toBe(1);
    expect(
      Object.prototype.hasOwnProperty.call(Object.prototype, "selected"),
    ).toBe(false);
  });
});
