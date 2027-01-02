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

  it("aggregates cacheStatus, degradedReason, and gemini_call_completed token totals into Markdown report", () => {
    const raw = [
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "ai",
        latencyMs: 120,
        cacheStatus: "hit_memory",
      }),
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "rule_based",
        latencyMs: 1,
        cacheStatus: "miss",
        degradedReason: "ai_budget_exceeded",
      }),
      JSON.stringify({
        event: "gemini_call_completed",
        roleId: "running-coach",
        attempts: 1,
        latencyMs: 400,
        promptTokens: 300,
        outputTokens: 150,
        totalTokens: 450,
      }),
    ].join("\n");

    const parsed = parseTelemetryLogs(raw);
    const report = buildImprovementReport(parsed);
    expect(report.cacheStatuses).toEqual([
      { reason: "hit_memory", count: 1 },
      { reason: "miss", count: 1 },
    ]);
    expect(report.degradedReasons).toEqual([
      { reason: "ai_budget_exceeded", count: 1 },
    ]);
    expect(report.totalPromptTokens).toBe(300);
    expect(report.totalOutputTokens).toBe(150);
    expect(report.totalTokens).toBe(450);

    const md = formatImprovementReportMarkdown(report);
    expect(md).toContain("hit_memory: 1");
    expect(md).toContain("ai_budget_exceeded: 1");
    expect(md).toContain("300 / 150 / 450");
  });

  it("drops invalid cache/degraded enums, unsafe/negative/float token counts, and cross-event fields", () => {
    const raw = [
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "ai",
        latencyMs: 100,
        cacheStatus: "unknown_status",
        degradedReason: "bad_reason",
        promptTokens: 999,
      }),
      JSON.stringify({
        event: "gemini_call_completed",
        roleId: "running-coach",
        cacheStatus: "hit_memory",
        degradedReason: "circuit_open",
        promptTokens: -1,
        outputTokens: 1.5,
        totalTokens: 1e308,
      }),
    ].join("\n");

    const parsed = parseTelemetryLogs(raw);
    expect(parsed[0]?.cacheStatus).toBeUndefined();
    expect(parsed[0]?.degradedReason).toBeUndefined();
    expect(parsed[0]?.promptTokens).toBeUndefined();
    expect(parsed[1]?.cacheStatus).toBeUndefined();
    expect(parsed[1]?.degradedReason).toBeUndefined();
    expect(parsed[1]?.promptTokens).toBeUndefined();
    expect(parsed[1]?.outputTokens).toBeUndefined();
    expect(parsed[1]?.totalTokens).toBeUndefined();

    const report = buildImprovementReport(parsed);
    expect(report.cacheStatuses).toEqual([]);
    expect(report.degradedReasons).toEqual([]);
    expect(report.totalTokens).toBe(0);
  });

  it("aggregates billing, direct request, quotaExceeded, and share funnel metrics into Markdown report", () => {
    const sid = "550e8400-e29b-41d4-a716-446655440000";
    const raw = [
      JSON.stringify({
        event: "client_telemetry",
        payload: { schemaVersion: 1, event: "pricing_viewed", sessionId: sid },
      }),
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          schemaVersion: 1,
          event: "checkout_clicked",
          sessionId: sid,
        },
      }),
      JSON.stringify({
        event: "client_telemetry",
        payload: { schemaVersion: 1, event: "portal_clicked", sessionId: sid },
      }),
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          schemaVersion: 1,
          event: "sync_code_issued",
          sessionId: sid,
        },
      }),
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          schemaVersion: 1,
          event: "sync_code_restored",
          sessionId: sid,
        },
      }),
      JSON.stringify({
        event: "stripe_checkout_synced",
        status: "active",
        stripeSessionId: "cs_live_secret",
        email: "user@example.com",
      }),
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: "running-coach",
        mode: "rule_based",
        latencyMs: 12,
        quotaExceeded: true,
      }),
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          schemaVersion: 1,
          event: "request_page_viewed",
          sessionId: sid,
          roleId: "running-coach",
        },
      }),
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          schemaVersion: 1,
          event: "request_submitted",
          sessionId: sid,
          roleId: "running-coach",
        },
      }),
      JSON.stringify({
        event: "direct_request_sent",
        roleId: "running-coach",
        referenceId: "REQ-SECRET99",
        email: "sender@example.com",
      }),
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          schemaVersion: 1,
          event: "share_clicked",
          sessionId: sid,
          roleId: "running-coach",
          channel: "x",
        },
      }),
      JSON.stringify({
        event: "share_clicked",
        roleId: "life-counselor",
        channel: "copy_link",
      }),
      JSON.stringify({
        event: "share_clicked",
        roleId: "life-counselor",
        channel: "invalid_channel",
      }),
    ].join("\n");

    const parsed = parseTelemetryLogs(raw);
    const report = buildImprovementReport(parsed);

    expect(report.funnel).toEqual({
      pricingViewed: 1,
      checkoutClicked: 1,
      portalClicked: 1,
      syncCodeIssued: 1,
      syncCodeRestored: 1,
      stripeCheckoutSynced: 1,
      quotaExceededCount: 1,
      requestPageViewed: 1,
      requestSubmitted: 1,
      directRequestSent: 1,
      shareClicks: 3,
      shareByChannel: [
        { reason: "copy_link", count: 1 },
        { reason: "x", count: 1 },
      ],
      samplePreviews: 0,
      intakeDepthQuickSwitches: 0,
      intakeDepthDetailedSwitches: 0,
      tipPageViewed: 0,
      tipCheckoutClicked: 0,
      tipCompletedCount: 0,
      tipCompletedTotalJpy: 0,
    });

    const md = formatImprovementReportMarkdown(report);
    expect(md).toContain("## 課金・直接依頼・共有ファネル");
    expect(md).toContain("1 → 1 → 1 (Portal: 1, 引き継ぎ発行/復元: 1/1)");
    expect(md).toContain("日次 AI 枠到達（ルールベース縮退）: 1");
    expect(md).toContain(
      "直接依頼画面表示 → 送信操作 → メール送信完了: 1 → 1 → 1",
    );
    expect(md).toContain("共有クリック: 3 (copy_link: 1, x: 1)");
    expect(md).not.toContain("REQ-SECRET99");
    expect(md).not.toContain("cs_live_secret");
    expect(md).not.toContain("sender@example.com");
    expect(md).not.toContain("user@example.com");
  });

  it("aggregates tatchan-bot chat, starter, share, and direct CTA metrics and surfaces Bot recommendations", () => {
    const raw = [
      JSON.stringify({
        event: "bot_chat_completed",
        mode: "ai",
        confidence: "high",
        quotaExceeded: false,
      }),
      JSON.stringify({
        event: "client_telemetry",
        payload: {
          schemaVersion: 1,
          event: "bot_chat_completed",
          sessionId: "550e8400-e29b-41d4-a716-446655440000",
          mode: "rule_based",
          confidence: "none",
          quotaExceeded: false,
        },
      }),
      JSON.stringify({
        event: "bot_chat_completed",
        mode: "rule_based",
        confidence: "none",
        quotaExceeded: false,
      }),
      JSON.stringify({
        event: "bot_chat_completed",
        mode: "rule_based",
        confidence: "medium",
        quotaExceeded: true,
      }),
      JSON.stringify({
        event: "bot_chat_completed",
        mode: "rule_based",
        confidence: "none",
        quotaExceeded: true,
      }),
      JSON.stringify({
        event: "bot_starter_clicked",
        category: "running",
      }),
      JSON.stringify({
        event: "bot_share_clicked",
        hasExcerpt: true,
      }),
      JSON.stringify({
        event: "bot_direct_cta_clicked",
        source: "no_info",
      }),
    ].join("\n");

    const report = buildImprovementReport(parseTelemetryLogs(raw));
    expect(report.bot).toMatchObject({
      chatTotal: 4,
      chatAi: 1,
      chatRuleBased: 3,
      chatQuotaExceeded: 2,
      confidenceHigh: 1,
      confidenceMedium: 1,
      confidenceNone: 2,
      noInfoRate: 0.5,
      quotaRate: 0.5,
      starterClicks: 1,
      shareClicks: 1,
      shareExcerptClicks: 1,
      shareGenericClicks: 0,
      directCtaClicks: 1,
    });
    expect(report.recommendations.some((r) => r.includes("公開情報なし"))).toBe(
      true,
    );

    const md = formatImprovementReportMarkdown(report);
    expect(md).toContain("## たっちゃんBot サマリー");
    expect(md).toContain("回答件数 (AI/抜粋): 4 (1/3)");
    expect(md).toContain("公開情報なし率: 50%");
    expect(md).toContain("引用あり: 1 / 定型: 0");

    const invalidRaw = [
      JSON.stringify({
        event: "bot_chat_completed",
        mode: "ai",
        confidence: "secret_text",
        quotaExceeded: "yes",
      }),
      JSON.stringify({
        event: "bot_starter_clicked",
        step: "ask_level",
        category: "running",
      }),
      JSON.stringify({
        event: "bot_starter_clicked",
        category: "malicious_cat",
      }),
      JSON.stringify({
        event: "bot_direct_cta_clicked",
        source: "malicious_src",
      }),
    ].join("\n");
    const invalidReport = buildImprovementReport(
      parseTelemetryLogs(invalidRaw),
    );
    expect(invalidReport.bot).toMatchObject({
      chatTotal: 1,
      chatQuotaExceeded: 0,
      confidenceHigh: 0,
      confidenceMedium: 0,
      confidenceNone: 0,
      starterByCategory: [{ reason: "running", count: 1 }],
      directCtaBySource: [],
    });
  });
});
