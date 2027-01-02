import {
  type RetrievalStrategy,
  VALID_RETRIEVAL_STRATEGIES,
} from "./knowledge-context.ts";
import { isOneOf, isRecord } from "./shift-common.ts";
import type { ShiftRoleId } from "./shifts.ts";
import {
  CLIENT_TELEMETRY_EVENT_NAMES,
  type FeedbackReason,
  type ShareChannel,
  type TrackedIntakeDepth,
  VALID_BOT_CONFIDENCES,
  VALID_BOT_DIRECT_CTA_SOURCES,
  VALID_BOT_STARTER_CATEGORIES,
  VALID_FEEDBACK_REASONS,
  VALID_GEMINI_FALLBACK_REASONS,
  VALID_INTAKE_DEPTHS,
  VALID_ROLE_IDS,
  VALID_SHARE_CHANNELS,
  VALID_SHIFT_REJECT_REASONS,
  VALID_STEPS,
  validateClientTelemetryEvent,
} from "./telemetry.ts";

export interface TelemetryLogRecord {
  readonly event: string;
  readonly roleId?: ShiftRoleId | null;
  readonly mode?: "ai" | "rule_based";
  readonly step?: string;
  readonly reason?: string;
  readonly rating?: "helpful" | "needs_work";
  readonly latencyMs?: number;
  readonly highDistress?: boolean;
  readonly contextVersion?: string;
  readonly retrievalStrategy?: RetrievalStrategy;
  readonly retrievalLatencyMs?: number;
  readonly droppedForBudgetCount?: number;
  readonly cacheStatus?: string;
  readonly degradedReason?: string;
  readonly promptTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly quotaExceeded?: boolean;
  readonly channel?: ShareChannel;
  readonly depth?: TrackedIntakeDepth;
  readonly amountJpy?: number;
}

export interface ReasonCount {
  readonly reason: string;
  readonly count: number;
}

export interface StepFriction {
  readonly step: string;
  readonly customInputOpened: number;
  readonly customInputSubmitted: number;
  readonly stepBack: number;
  readonly sessionReset: number;
}

export interface RoleMetrics {
  readonly roleId: ShiftRoleId;
  readonly selected: number;
  readonly generations: number;
  readonly aiGenerations: number;
  readonly ruleBasedGenerations: number;
  readonly fallbackCount: number;
  readonly fallbackRate: number | null;
  readonly topFallbackReasons: readonly ReasonCount[];
  readonly avgLatencyMs: number | null;
  readonly p95LatencyMs: number | null;
  readonly rejectedCount: number;
  readonly highDistressCount: number;
  readonly copied: number;
  readonly adjusted: number;
  readonly restarted: number;
  readonly resetCount: number;
  readonly helpfulCount: number;
  readonly needsWorkCount: number;
  readonly helpfulRate: number | null;
  readonly topReasons: readonly ReasonCount[];
}

export interface FunnelMetrics {
  readonly pricingViewed: number;
  readonly checkoutClicked: number;
  readonly portalClicked: number;
  readonly syncCodeIssued: number;
  readonly syncCodeRestored: number;
  readonly stripeCheckoutSynced: number;
  readonly quotaExceededCount: number;
  readonly requestPageViewed: number;
  readonly requestSubmitted: number;
  readonly directRequestSent: number;
  readonly shareClicks: number;
  readonly shareByChannel: readonly ReasonCount[];
  readonly samplePreviews: number;
  readonly intakeDepthQuickSwitches: number;
  readonly intakeDepthDetailedSwitches: number;
  readonly tipPageViewed: number;
  readonly tipCheckoutClicked: number;
  readonly tipCompletedCount: number;
  readonly tipCompletedTotalJpy: number;
}

export interface BotMetrics {
  readonly chatTotal: number;
  readonly chatAi: number;
  readonly chatRuleBased: number;
  readonly chatQuotaExceeded: number;
  readonly confidenceHigh: number;
  readonly confidenceMedium: number;
  readonly confidenceNone: number;
  readonly noInfoRate: number | null;
  readonly quotaRate: number | null;
  readonly starterClicks: number;
  readonly starterByCategory: readonly ReasonCount[];
  readonly shareClicks: number;
  readonly shareExcerptClicks: number;
  readonly shareGenericClicks: number;
  readonly directCtaClicks: number;
  readonly directCtaBySource: readonly ReasonCount[];
}

export interface ImprovementReport {
  readonly totalEvents: number;
  readonly byRole: Readonly<Record<ShiftRoleId, RoleMetrics>>;
  readonly bot: BotMetrics;
  readonly stepFriction: readonly StepFriction[];
  readonly fallbackReasons: readonly ReasonCount[];
  readonly cacheStatuses: readonly ReasonCount[];
  readonly degradedReasons: readonly ReasonCount[];
  readonly funnel: FunnelMetrics;
  readonly totalPromptTokens: number;
  readonly totalOutputTokens: number;
  readonly totalTokens: number;
  readonly unhandledErrorCount: number;
  readonly recommendations: readonly string[];
}

const VALID_CACHE_STATUSES: readonly string[] = [
  "hit_memory",
  "hit_edge",
  "coalesced",
  "miss",
  "bypass",
];

const VALID_DEGRADED_REASONS: readonly string[] = [
  "ai_budget_exceeded",
  "circuit_open",
  "concurrency_limited",
];

const SERVER_EVENTS: ReadonlySet<string> = new Set([
  "shift_generation_completed",
  "shift_generation_rejected",
  "gemini_fallback",
  "gemini_call_completed",
  "direct_request_sent",
  "stripe_checkout_synced",
  "stripe_tip_completed",
  "worker_unhandled_error",
]);

const CONTEXT_VERSION_RE = /^[a-z0-9.+_-]{1,64}$/i;
const MAX_PARSE_DEPTH = 12;

function escapeMarkdownText(raw: string): string {
  return raw
    .replace(/[\r\n]+/g, " ")
    .replace(/\|/g, "\\|")
    .replace(/`/g, "\\`")
    .replace(/^([#>\-+])/, "\\$1");
}

function normalizeClientEvent(value: unknown): TelemetryLogRecord | null {
  const validated = validateClientTelemetryEvent(value);
  if (!validated.ok) {
    return null;
  }
  const data = validated.data;
  switch (data.event) {
    case "role_selected":
    case "deliverable_adjusted":
    case "role_restarted":
      return { event: data.event, roleId: data.roleId };
    case "step_back":
    case "custom_input_opened":
    case "custom_input_submitted":
    case "session_reset":
      return { event: data.event, roleId: data.roleId, step: data.step };
    case "deliverable_copied":
      return { event: data.event, roleId: data.roleId, mode: data.mode };
    case "feedback_submitted":
      return {
        event: data.event,
        roleId: data.roleId,
        mode: data.mode,
        rating: data.rating,
        ...(data.reason !== undefined ? { reason: data.reason } : {}),
      };
    case "pricing_viewed":
    case "checkout_clicked":
    case "portal_clicked":
    case "sync_code_issued":
    case "sync_code_restored":
      return { event: data.event };
    case "request_page_viewed":
    case "request_submitted":
      return { event: data.event, roleId: data.roleId };
    case "share_clicked":
      return { event: data.event, roleId: data.roleId, channel: data.channel };
    case "sample_previewed":
      return { event: data.event, roleId: data.roleId };
    case "intake_depth_changed":
      return { event: data.event, roleId: data.roleId, depth: data.depth };
    case "tip_page_viewed":
      return { event: data.event, roleId: data.roleId };
    case "tip_checkout_clicked":
      return {
        event: data.event,
        roleId: data.roleId,
        amountJpy: data.amountJpy,
      };
    case "bot_starter_clicked":
      return { event: data.event, step: data.category };
    case "bot_chat_completed":
      return {
        event: data.event,
        mode: data.mode,
        quotaExceeded: data.quotaExceeded,
        reason: data.confidence,
      };
    case "bot_share_clicked":
      return {
        event: data.event,
        reason: data.hasExcerpt ? "excerpt" : "generic",
      };
    case "bot_direct_cta_clicked":
      return { event: data.event, reason: data.source };
  }
}

function normalizeRecord(value: unknown): TelemetryLogRecord | null {
  if (!isRecord(value)) {
    return null;
  }

  if (value.event === "client_telemetry") {
    return isRecord(value.payload) ? normalizeClientEvent(value.payload) : null;
  }

  if (typeof value.event !== "string") {
    return null;
  }

  if (CLIENT_TELEMETRY_EVENT_NAMES.has(value.event)) {
    const roleId =
      value.roleId === null
        ? null
        : isOneOf(value.roleId, VALID_ROLE_IDS)
          ? value.roleId
          : undefined;
    const step =
      value.event === "bot_starter_clicked"
        ? isOneOf(value.category, VALID_BOT_STARTER_CATEGORIES)
          ? value.category
          : isOneOf(value.step, VALID_BOT_STARTER_CATEGORIES)
            ? value.step
            : undefined
        : isOneOf(value.step, VALID_STEPS)
          ? value.step
          : undefined;
    const reason =
      value.event === "feedback_submitted" &&
      isOneOf(value.reason, VALID_FEEDBACK_REASONS)
        ? value.reason
        : value.event === "bot_chat_completed" &&
            isOneOf(value.confidence, VALID_BOT_CONFIDENCES)
          ? value.confidence
          : value.event === "bot_chat_completed" &&
              isOneOf(value.reason, VALID_BOT_CONFIDENCES)
            ? value.reason
            : value.event === "bot_direct_cta_clicked" &&
                isOneOf(value.source, VALID_BOT_DIRECT_CTA_SOURCES)
              ? value.source
              : value.event === "bot_direct_cta_clicked" &&
                  isOneOf(value.reason, VALID_BOT_DIRECT_CTA_SOURCES)
                ? value.reason
                : value.event === "bot_share_clicked" &&
                    typeof value.hasExcerpt === "boolean"
                  ? value.hasExcerpt
                    ? "excerpt"
                    : "generic"
                  : value.event === "bot_share_clicked" &&
                      (value.reason === "excerpt" || value.reason === "generic")
                    ? value.reason
                    : undefined;
    const channel =
      value.event === "share_clicked" &&
      isOneOf(value.channel, VALID_SHARE_CHANNELS)
        ? value.channel
        : undefined;
    const depth =
      value.event === "intake_depth_changed" &&
      isOneOf(value.depth, VALID_INTAKE_DEPTHS)
        ? value.depth
        : undefined;

    return {
      event: value.event,
      ...(roleId !== undefined ? { roleId } : {}),
      ...(value.mode === "ai" || value.mode === "rule_based"
        ? { mode: value.mode }
        : {}),
      ...(step !== undefined ? { step } : {}),
      ...(reason !== undefined ? { reason } : {}),
      ...(channel !== undefined ? { channel } : {}),
      ...(depth !== undefined ? { depth } : {}),
      ...(value.event === "bot_chat_completed" &&
      typeof value.quotaExceeded === "boolean"
        ? { quotaExceeded: value.quotaExceeded }
        : {}),
      ...(typeof value.amountJpy === "number" &&
      Number.isInteger(value.amountJpy) &&
      value.amountJpy > 0 &&
      value.amountJpy <= 100_000
        ? { amountJpy: value.amountJpy }
        : {}),
      ...(value.rating === "helpful" || value.rating === "needs_work"
        ? { rating: value.rating }
        : {}),
    };
  }

  if (!SERVER_EVENTS.has(value.event)) {
    return null;
  }

  const roleId = isOneOf(value.roleId, VALID_ROLE_IDS)
    ? value.roleId
    : undefined;
  const reason =
    value.event === "shift_generation_rejected" &&
    isOneOf(value.reason, VALID_SHIFT_REJECT_REASONS)
      ? value.reason
      : value.event === "gemini_fallback" &&
          isOneOf(value.reason, VALID_GEMINI_FALLBACK_REASONS)
        ? value.reason
        : undefined;

  return {
    event: value.event,
    ...(roleId !== undefined ? { roleId } : {}),
    ...(value.mode === "ai" || value.mode === "rule_based"
      ? { mode: value.mode }
      : {}),
    ...(reason !== undefined ? { reason } : {}),
    ...(typeof value.latencyMs === "number" &&
    Number.isFinite(value.latencyMs) &&
    value.latencyMs >= 0
      ? { latencyMs: value.latencyMs }
      : {}),
    ...(typeof value.highDistress === "boolean"
      ? { highDistress: value.highDistress }
      : {}),
    ...(value.event === "shift_generation_completed" &&
    typeof value.quotaExceeded === "boolean"
      ? { quotaExceeded: value.quotaExceeded }
      : {}),
    ...(typeof value.contextVersion === "string" &&
    CONTEXT_VERSION_RE.test(value.contextVersion)
      ? { contextVersion: value.contextVersion }
      : {}),
    ...(isOneOf(value.retrievalStrategy, VALID_RETRIEVAL_STRATEGIES)
      ? { retrievalStrategy: value.retrievalStrategy }
      : {}),
    ...(typeof value.retrievalLatencyMs === "number" &&
    Number.isFinite(value.retrievalLatencyMs) &&
    value.retrievalLatencyMs >= 0
      ? { retrievalLatencyMs: value.retrievalLatencyMs }
      : {}),
    ...(typeof value.droppedForBudgetCount === "number" &&
    Number.isSafeInteger(value.droppedForBudgetCount) &&
    value.droppedForBudgetCount >= 0
      ? { droppedForBudgetCount: value.droppedForBudgetCount }
      : {}),
    ...(value.event === "shift_generation_completed" &&
    isOneOf(value.cacheStatus, VALID_CACHE_STATUSES)
      ? { cacheStatus: value.cacheStatus }
      : {}),
    ...(value.event === "shift_generation_completed" &&
    isOneOf(value.degradedReason, VALID_DEGRADED_REASONS)
      ? { degradedReason: value.degradedReason }
      : {}),
    ...(value.event === "gemini_call_completed" &&
    typeof value.promptTokens === "number" &&
    Number.isSafeInteger(value.promptTokens) &&
    value.promptTokens >= 0
      ? { promptTokens: value.promptTokens }
      : {}),
    ...(value.event === "gemini_call_completed" &&
    typeof value.outputTokens === "number" &&
    Number.isSafeInteger(value.outputTokens) &&
    value.outputTokens >= 0
      ? { outputTokens: value.outputTokens }
      : {}),
    ...(value.event === "gemini_call_completed" &&
    typeof value.totalTokens === "number" &&
    Number.isSafeInteger(value.totalTokens) &&
    value.totalTokens >= 0
      ? { totalTokens: value.totalTokens }
      : {}),
    ...(value.event === "stripe_tip_completed" &&
    typeof value.amountJpy === "number" &&
    Number.isInteger(value.amountJpy) &&
    value.amountJpy > 0 &&
    value.amountJpy <= 100_000
      ? { amountJpy: value.amountJpy }
      : {}),
  };
}

function collectRecordsFromUnknown(
  value: unknown,
  out: TelemetryLogRecord[],
  depth = 0,
): void {
  if (depth > MAX_PARSE_DEPTH) {
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectRecordsFromUnknown(item, out, depth + 1);
    }
    return;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
      return;
    }
    try {
      const parsed: unknown = JSON.parse(trimmed);
      collectRecordsFromUnknown(parsed, out, depth + 1);
    } catch {
      return;
    }
    return;
  }

  if (!isRecord(value)) {
    return;
  }

  const direct = normalizeRecord(value);
  if (direct !== null) {
    out.push(direct);
    return;
  }

  if (Array.isArray(value.logs)) {
    collectRecordsFromUnknown(value.logs, out, depth + 1);
  }
  if (value.message !== undefined) {
    collectRecordsFromUnknown(value.message, out, depth + 1);
  }
}

export function parseTelemetryLogs(
  rawJsonOrJsonl: string,
): readonly TelemetryLogRecord[] {
  const trimmed = rawJsonOrJsonl.trim();
  if (trimmed.length === 0) {
    return [];
  }

  const out: TelemetryLogRecord[] = [];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    collectRecordsFromUnknown(trimmed, out);
    if (out.length > 0) {
      return out;
    }
  }

  for (const line of trimmed.split(/\r?\n/)) {
    const candidate = line.trim();
    if (candidate.length === 0) {
      continue;
    }
    collectRecordsFromUnknown(candidate, out);
  }
  return out;
}

function sortCounts(map: ReadonlyMap<string, number>): readonly ReasonCount[] {
  return [...map.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));
}

function calcPercentile(
  sorted: readonly number[],
  percentile: number,
): number | null {
  if (sorted.length === 0) {
    return null;
  }
  const index = Math.min(
    sorted.length - 1,
    Math.ceil(sorted.length * percentile) - 1,
  );
  return sorted[index] ?? null;
}

function buildRecommendations(
  byRole: Readonly<Record<ShiftRoleId, RoleMetrics>>,
  bot: BotMetrics,
  stepFriction: readonly StepFriction[],
  unhandledErrorCount: number,
): readonly string[] {
  const actions: string[] = [];

  if (unhandledErrorCount > 0) {
    actions.push(
      `[最優先] 未処理エラーが ${unhandledErrorCount} 件発生しています。Workers Logs の worker_unhandled_error を確認してください。`,
    );
  }

  if (bot.chatTotal >= 4 && bot.noInfoRate !== null && bot.noInfoRate >= 0.25) {
    actions.push(
      `[たっちゃんBot ナレッジ補完] 「公開情報なし」率が ${Math.round(bot.noInfoRate * 100)}%（${bot.confidenceNone}/${bot.chatTotal}）です。/direct の質問傾向やスターター設計を見直してください。`,
    );
  }
  if (bot.chatTotal >= 5 && bot.quotaRate !== null && bot.quotaRate >= 0.2) {
    actions.push(
      `[たっちゃんBot 上限到達] 日次 AI 上限到達率が ${Math.round(bot.quotaRate * 100)}%（${bot.chatQuotaExceeded}/${bot.chatTotal}）です。抜粋回答の精度や Plus 導線を確認してください。`,
    );
  }

  for (const roleId of VALID_ROLE_IDS) {
    const metrics = byRole[roleId];
    if (
      metrics.generations >= 2 &&
      metrics.fallbackRate !== null &&
      metrics.fallbackRate >= 0.2
    ) {
      const topFallback = metrics.topFallbackReasons[0]?.reason ?? "unknown";
      actions.push(
        `[AI安定性] ${roleId} のフォールバック率が ${Math.round(metrics.fallbackRate * 100)}% です（最多理由: ${escapeMarkdownText(topFallback)}）。タイムアウトやスキーマ不一致を確認してください。`,
      );
    }

    const totalFeedback = metrics.helpfulCount + metrics.needsWorkCount;
    if (
      totalFeedback >= 2 &&
      metrics.helpfulRate !== null &&
      metrics.helpfulRate < 0.7
    ) {
      const topReason = metrics.topReasons[0];
      const reasonSuffix = topReason
        ? `（最多理由: ${escapeMarkdownText(topReason.reason)} × ${topReason.count}）`
        : "";
      actions.push(
        `[品質改善] ${roleId} の「役に立った」率が ${Math.round(metrics.helpfulRate * 100)}% です${reasonSuffix}。プロンプト・ルールベース・初期トーンを見直してください。`,
      );
    }

    if (
      metrics.generations >= 3 &&
      metrics.adjusted / metrics.generations >= 0.4
    ) {
      actions.push(
        `[初期値調整] ${roleId} で再調整率が ${Math.round((metrics.adjusted / metrics.generations) * 100)}% と高めです。初回出力の負荷/やさしさ設定を調整すると満足度向上が見込めます。`,
      );
    }
  }

  const highDistressCount = byRole["life-counselor"].highDistressCount;
  if (highDistressCount > 0) {
    actions.push(
      `[セーフティ確認] life-counselor で強い消耗状態が ${highDistressCount} 件記録されています。相談窓口の視認性と案内文の丁寧さを点検してください。`,
    );
  }

  const topCustomStep = [...stepFriction]
    .filter((item) => item.customInputOpened >= 2)
    .sort((a, b) => b.customInputOpened - a.customInputOpened)[0];
  if (topCustomStep) {
    actions.push(
      `[プリセット改善] ${escapeMarkdownText(topCustomStep.step)} で自由入力が ${topCustomStep.customInputOpened} 回開かれました。代表的な選択チップを追加して入力手間を減らしましょう。`,
    );
  }

  const topBackStep = [...stepFriction]
    .filter((item) => item.stepBack >= 2)
    .sort((a, b) => b.stepBack - a.stepBack)[0];
  if (topBackStep) {
    actions.push(
      `[UX改善] ${escapeMarkdownText(topBackStep.step)} で「1つ戻る」が ${topBackStep.stepBack} 回発生しています。質問文や選択肢ラベルの分かりやすさを見直しましょう。`,
    );
  }

  return actions;
}

export function buildImprovementReport(
  records: readonly TelemetryLogRecord[],
): ImprovementReport {
  interface MutableRoleBucket {
    selected: number;
    generations: number;
    aiGenerations: number;
    ruleBasedGenerations: number;
    fallbackCount: number;
    fallbackReasons: Map<string, number>;
    latencies: number[];
    rejectedCount: number;
    highDistressCount: number;
    copied: number;
    adjusted: number;
    restarted: number;
    resetCount: number;
    helpfulCount: number;
    needsWorkCount: number;
    reasons: Map<FeedbackReason | string, number>;
  }

  const createBucket = (): MutableRoleBucket => ({
    selected: 0,
    generations: 0,
    aiGenerations: 0,
    ruleBasedGenerations: 0,
    fallbackCount: 0,
    fallbackReasons: new Map<string, number>(),
    latencies: [],
    rejectedCount: 0,
    highDistressCount: 0,
    copied: 0,
    adjusted: 0,
    restarted: 0,
    resetCount: 0,
    helpfulCount: 0,
    needsWorkCount: 0,
    reasons: new Map<string, number>(),
  });

  const buckets: Record<ShiftRoleId, MutableRoleBucket> = {
    "running-coach": createBucket(),
    "whyly-tutor": createBucket(),
    "automation-engineer": createBucket(),
    "life-counselor": createBucket(),
  };

  const stepMap = new Map<
    string,
    {
      customInputOpened: number;
      customInputSubmitted: number;
      stepBack: number;
      sessionReset: number;
    }
  >();
  const fallbackReasonsMap = new Map<string, number>();
  const cacheStatusesMap = new Map<string, number>();
  const degradedReasonsMap = new Map<string, number>();
  const shareChannelMap = new Map<string, number>();
  const botStarterCategoryMap = new Map<string, number>();
  const botDirectCtaSourceMap = new Map<string, number>();
  let botChatTotal = 0;
  let botChatAi = 0;
  let botChatRuleBased = 0;
  let botChatQuotaExceeded = 0;
  let botConfidenceHigh = 0;
  let botConfidenceMedium = 0;
  let botConfidenceNone = 0;
  let botStarterClicks = 0;
  let botShareClicks = 0;
  let botShareExcerptClicks = 0;
  let botShareGenericClicks = 0;
  let botDirectCtaClicks = 0;
  let pricingViewed = 0;
  let checkoutClicked = 0;
  let portalClicked = 0;
  let syncCodeIssued = 0;
  let syncCodeRestored = 0;
  let stripeCheckoutSynced = 0;
  let quotaExceededCount = 0;
  let requestPageViewed = 0;
  let requestSubmitted = 0;
  let directRequestSent = 0;
  let shareClicks = 0;
  let samplePreviews = 0;
  let intakeDepthQuickSwitches = 0;
  let intakeDepthDetailedSwitches = 0;
  let tipPageViewed = 0;
  let tipCheckoutClicked = 0;
  let tipCompletedCount = 0;
  let tipCompletedTotalJpy = 0;
  let totalPromptTokens = 0;
  let totalOutputTokens = 0;
  let totalTokens = 0;
  let unhandledErrorCount = 0;

  const ensureStep = (step: string) => {
    let entry = stepMap.get(step);
    if (!entry) {
      entry = {
        customInputOpened: 0,
        customInputSubmitted: 0,
        stepBack: 0,
        sessionReset: 0,
      };
      stepMap.set(step, entry);
    }
    return entry;
  };

  for (const record of records) {
    const roleBucket = isOneOf(record.roleId, VALID_ROLE_IDS)
      ? buckets[record.roleId]
      : null;
    const safeStep = isOneOf(record.step, VALID_STEPS)
      ? record.step
      : undefined;

    switch (record.event) {
      case "role_selected":
        if (roleBucket) roleBucket.selected += 1;
        break;
      case "shift_generation_completed":
        if (roleBucket) {
          roleBucket.generations += 1;
          if (record.mode === "ai") {
            roleBucket.aiGenerations += 1;
          } else if (record.mode === "rule_based") {
            roleBucket.ruleBasedGenerations += 1;
          }
          if (
            record.latencyMs !== undefined &&
            Number.isFinite(record.latencyMs) &&
            record.latencyMs >= 0
          ) {
            roleBucket.latencies.push(record.latencyMs);
          }
          if (record.highDistress) {
            roleBucket.highDistressCount += 1;
          }
        }
        if (isOneOf(record.cacheStatus, VALID_CACHE_STATUSES)) {
          cacheStatusesMap.set(
            record.cacheStatus,
            (cacheStatusesMap.get(record.cacheStatus) ?? 0) + 1,
          );
        }
        if (isOneOf(record.degradedReason, VALID_DEGRADED_REASONS)) {
          degradedReasonsMap.set(
            record.degradedReason,
            (degradedReasonsMap.get(record.degradedReason) ?? 0) + 1,
          );
        }
        if (record.quotaExceeded === true) {
          quotaExceededCount += 1;
        }
        break;
      case "gemini_call_completed":
        if (
          typeof record.promptTokens === "number" &&
          Number.isSafeInteger(record.promptTokens) &&
          record.promptTokens >= 0
        ) {
          totalPromptTokens += record.promptTokens;
        }
        if (
          typeof record.outputTokens === "number" &&
          Number.isSafeInteger(record.outputTokens) &&
          record.outputTokens >= 0
        ) {
          totalOutputTokens += record.outputTokens;
        }
        if (
          typeof record.totalTokens === "number" &&
          Number.isSafeInteger(record.totalTokens) &&
          record.totalTokens >= 0
        ) {
          totalTokens += record.totalTokens;
        }
        break;
      case "gemini_fallback": {
        const reason = isOneOf(record.reason, VALID_GEMINI_FALLBACK_REASONS)
          ? record.reason
          : "unknown";
        fallbackReasonsMap.set(
          reason,
          (fallbackReasonsMap.get(reason) ?? 0) + 1,
        );
        if (roleBucket) {
          roleBucket.fallbackCount += 1;
          roleBucket.fallbackReasons.set(
            reason,
            (roleBucket.fallbackReasons.get(reason) ?? 0) + 1,
          );
        }
        break;
      }
      case "shift_generation_rejected":
        if (roleBucket) roleBucket.rejectedCount += 1;
        break;
      case "deliverable_copied":
        if (roleBucket) roleBucket.copied += 1;
        break;
      case "deliverable_adjusted":
        if (roleBucket) roleBucket.adjusted += 1;
        break;
      case "role_restarted":
        if (roleBucket) roleBucket.restarted += 1;
        break;
      case "session_reset":
        if (roleBucket) roleBucket.resetCount += 1;
        if (safeStep) ensureStep(safeStep).sessionReset += 1;
        break;
      case "custom_input_opened":
        if (safeStep) ensureStep(safeStep).customInputOpened += 1;
        break;
      case "custom_input_submitted":
        if (safeStep) ensureStep(safeStep).customInputSubmitted += 1;
        break;
      case "step_back":
        if (safeStep) ensureStep(safeStep).stepBack += 1;
        break;
      case "feedback_submitted":
        if (roleBucket) {
          if (record.rating === "helpful") {
            roleBucket.helpfulCount += 1;
          } else if (record.rating === "needs_work") {
            roleBucket.needsWorkCount += 1;
            if (isOneOf(record.reason, VALID_FEEDBACK_REASONS)) {
              roleBucket.reasons.set(
                record.reason,
                (roleBucket.reasons.get(record.reason) ?? 0) + 1,
              );
            }
          }
        }
        break;
      case "pricing_viewed":
        pricingViewed += 1;
        break;
      case "checkout_clicked":
        checkoutClicked += 1;
        break;
      case "portal_clicked":
        portalClicked += 1;
        break;
      case "sync_code_issued":
        syncCodeIssued += 1;
        break;
      case "sync_code_restored":
        syncCodeRestored += 1;
        break;
      case "stripe_checkout_synced":
        stripeCheckoutSynced += 1;
        break;
      case "request_page_viewed":
        requestPageViewed += 1;
        break;
      case "request_submitted":
        requestSubmitted += 1;
        break;
      case "direct_request_sent":
        directRequestSent += 1;
        break;
      case "share_clicked":
        shareClicks += 1;
        if (isOneOf(record.channel, VALID_SHARE_CHANNELS)) {
          shareChannelMap.set(
            record.channel,
            (shareChannelMap.get(record.channel) ?? 0) + 1,
          );
        }
        break;
      case "sample_previewed":
        samplePreviews += 1;
        break;
      case "intake_depth_changed":
        if (record.depth === "quick") {
          intakeDepthQuickSwitches += 1;
        } else if (record.depth === "detailed") {
          intakeDepthDetailedSwitches += 1;
        }
        break;
      case "tip_page_viewed":
        tipPageViewed += 1;
        break;
      case "tip_checkout_clicked":
        tipCheckoutClicked += 1;
        break;
      case "stripe_tip_completed":
        tipCompletedCount += 1;
        if (
          record.amountJpy !== undefined &&
          Number.isInteger(record.amountJpy) &&
          record.amountJpy > 0
        ) {
          tipCompletedTotalJpy += record.amountJpy;
        }
        break;
      case "worker_unhandled_error":
        unhandledErrorCount += 1;
        break;
      case "bot_chat_completed":
        botChatTotal += 1;
        if (record.mode === "ai") {
          botChatAi += 1;
        } else if (record.mode === "rule_based") {
          botChatRuleBased += 1;
        }
        if (record.quotaExceeded === true) {
          botChatQuotaExceeded += 1;
        }
        if (record.reason === "high") {
          botConfidenceHigh += 1;
        } else if (record.reason === "medium") {
          botConfidenceMedium += 1;
        } else if (record.reason === "none") {
          botConfidenceNone += 1;
        }
        break;
      case "bot_starter_clicked":
        botStarterClicks += 1;
        if (
          record.step !== undefined &&
          isOneOf(record.step, VALID_BOT_STARTER_CATEGORIES)
        ) {
          botStarterCategoryMap.set(
            record.step,
            (botStarterCategoryMap.get(record.step) ?? 0) + 1,
          );
        }
        break;
      case "bot_share_clicked":
        botShareClicks += 1;
        if (record.reason === "excerpt") {
          botShareExcerptClicks += 1;
        } else if (record.reason === "generic") {
          botShareGenericClicks += 1;
        }
        break;
      case "bot_direct_cta_clicked":
        botDirectCtaClicks += 1;
        if (
          record.reason !== undefined &&
          isOneOf(record.reason, VALID_BOT_DIRECT_CTA_SOURCES)
        ) {
          botDirectCtaSourceMap.set(
            record.reason,
            (botDirectCtaSourceMap.get(record.reason) ?? 0) + 1,
          );
        }
        break;
      default:
        break;
    }
  }

  const buildRoleMetrics = (roleId: ShiftRoleId): RoleMetrics => {
    const b = buckets[roleId];
    const sortedLatencies = [...b.latencies].sort((a, bVal) => a - bVal);
    const avgLatencyMs =
      sortedLatencies.length > 0
        ? Math.round(
            sortedLatencies.reduce((sum, v) => sum + v, 0) /
              sortedLatencies.length,
          )
        : null;
    const totalFeedback = b.helpfulCount + b.needsWorkCount;

    return {
      roleId,
      selected: b.selected,
      generations: b.generations,
      aiGenerations: b.aiGenerations,
      ruleBasedGenerations: b.ruleBasedGenerations,
      fallbackCount: b.fallbackCount,
      fallbackRate: b.generations > 0 ? b.fallbackCount / b.generations : null,
      topFallbackReasons: sortCounts(b.fallbackReasons),
      avgLatencyMs,
      p95LatencyMs: calcPercentile(sortedLatencies, 0.95),
      rejectedCount: b.rejectedCount,
      highDistressCount: b.highDistressCount,
      copied: b.copied,
      adjusted: b.adjusted,
      restarted: b.restarted,
      resetCount: b.resetCount,
      helpfulCount: b.helpfulCount,
      needsWorkCount: b.needsWorkCount,
      helpfulRate: totalFeedback > 0 ? b.helpfulCount / totalFeedback : null,
      topReasons: sortCounts(b.reasons),
    };
  };

  const byRole: Record<ShiftRoleId, RoleMetrics> = {
    "running-coach": buildRoleMetrics("running-coach"),
    "whyly-tutor": buildRoleMetrics("whyly-tutor"),
    "automation-engineer": buildRoleMetrics("automation-engineer"),
    "life-counselor": buildRoleMetrics("life-counselor"),
  };

  const stepFriction: StepFriction[] = [...stepMap.entries()]
    .map(([step, counts]) => ({ step, ...counts }))
    .sort(
      (a, b) =>
        b.customInputOpened +
        b.customInputSubmitted +
        b.stepBack +
        b.sessionReset -
        (a.customInputOpened +
          a.customInputSubmitted +
          a.stepBack +
          a.sessionReset),
    );

  const fallbackReasons = sortCounts(fallbackReasonsMap);
  const cacheStatuses = sortCounts(cacheStatusesMap);
  const degradedReasons = sortCounts(degradedReasonsMap);
  const funnel: FunnelMetrics = {
    pricingViewed,
    checkoutClicked,
    portalClicked,
    syncCodeIssued,
    syncCodeRestored,
    stripeCheckoutSynced,
    quotaExceededCount,
    requestPageViewed,
    requestSubmitted,
    directRequestSent,
    shareClicks,
    shareByChannel: sortCounts(shareChannelMap),
    samplePreviews,
    intakeDepthQuickSwitches,
    intakeDepthDetailedSwitches,
    tipPageViewed,
    tipCheckoutClicked,
    tipCompletedCount,
    tipCompletedTotalJpy,
  };
  const bot: BotMetrics = {
    chatTotal: botChatTotal,
    chatAi: botChatAi,
    chatRuleBased: botChatRuleBased,
    chatQuotaExceeded: botChatQuotaExceeded,
    confidenceHigh: botConfidenceHigh,
    confidenceMedium: botConfidenceMedium,
    confidenceNone: botConfidenceNone,
    noInfoRate: botChatTotal > 0 ? botConfidenceNone / botChatTotal : null,
    quotaRate: botChatTotal > 0 ? botChatQuotaExceeded / botChatTotal : null,
    starterClicks: botStarterClicks,
    starterByCategory: sortCounts(botStarterCategoryMap),
    shareClicks: botShareClicks,
    shareExcerptClicks: botShareExcerptClicks,
    shareGenericClicks: botShareGenericClicks,
    directCtaClicks: botDirectCtaClicks,
    directCtaBySource: sortCounts(botDirectCtaSourceMap),
  };
  const recommendations = buildRecommendations(
    byRole,
    bot,
    stepFriction,
    unhandledErrorCount,
  );

  return {
    totalEvents: records.length,
    byRole,
    bot,
    stepFriction,
    fallbackReasons,
    cacheStatuses,
    degradedReasons,
    funnel,
    totalPromptTokens,
    totalOutputTokens,
    totalTokens,
    unhandledErrorCount,
    recommendations,
  };
}

function formatPct(value: number | null): string {
  return value === null ? "-" : `${Math.round(value * 100)}%`;
}

function formatMs(value: number | null): string {
  return value === null ? "-" : `${value}ms`;
}

export function formatImprovementReportMarkdown(
  report: ImprovementReport,
): string {
  const totalRejected = VALID_ROLE_IDS.reduce(
    (sum, roleId) => sum + report.byRole[roleId].rejectedCount,
    0,
  );
  const lines: string[] = [
    "# ログドリブン改善レポート",
    "",
    `- イベント件数: ${report.totalEvents}`,
    `- 未処理エラー: ${report.unhandledErrorCount}`,
    `- 拒否リクエスト (413/429/400): ${totalRejected}`,
    `- 高負荷検知件数 (life-counselor): ${report.byRole["life-counselor"].highDistressCount}`,
    "",
    "## たっちゃんBot サマリー",
    "",
    `- 回答件数 (AI/抜粋): ${report.bot.chatTotal} (${report.bot.chatAi}/${report.bot.chatRuleBased}) / 上限到達: ${report.bot.chatQuotaExceeded} (${formatPct(report.bot.quotaRate)})`,
    `- 根拠確度 (high/medium/none): ${report.bot.confidenceHigh}/${report.bot.confidenceMedium}/${report.bot.confidenceNone} / 公開情報なし率: ${formatPct(report.bot.noInfoRate)}`,
    `- スターター質問クリック: ${report.bot.starterClicks} (${report.bot.starterByCategory.length > 0 ? report.bot.starterByCategory.map((item) => `${escapeMarkdownText(item.reason)}: ${item.count}`).join(", ") : "該当なし"})`,
    `- 引用シェアクリック: ${report.bot.shareClicks} (引用あり: ${report.bot.shareExcerptClicks} / 定型: ${report.bot.shareGenericClicks})`,
    `- 「本人に直接聞く」遷移: ${report.bot.directCtaClicks} (${report.bot.directCtaBySource.length > 0 ? report.bot.directCtaBySource.map((item) => `${escapeMarkdownText(item.reason)}: ${item.count}`).join(", ") : "該当なし"})`,
    "",
    "## シフト別サマリー",
    "",
    "| シフト | 選択 | 生成 (AI/RB) | フォールバック率 | 平均/P95 | コピー | 再調整 | 再開始/中断 | 拒否 | 満足率 | 主な不満理由 |",
    "|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---|",
  ];

  for (const roleId of VALID_ROLE_IDS) {
    const m = report.byRole[roleId];
    const reasons =
      m.topReasons.length > 0
        ? m.topReasons
            .slice(0, 2)
            .map((r) => `${escapeMarkdownText(r.reason)}(${r.count})`)
            .join(", ")
        : "-";
    lines.push(
      `| ${roleId} | ${m.selected} | ${m.generations} (${m.aiGenerations}/${m.ruleBasedGenerations}) | ${formatPct(m.fallbackRate)} | ${formatMs(m.avgLatencyMs)} / ${formatMs(m.p95LatencyMs)} | ${m.copied} | ${m.adjusted} | ${m.restarted}/${m.resetCount} | ${m.rejectedCount} | ${formatPct(m.helpfulRate)} | ${reasons} |`,
    );
  }

  lines.push("", "## AI フォールバック理由内訳", "");
  if (report.fallbackReasons.length === 0) {
    lines.push("該当なし");
  } else {
    for (const item of report.fallbackReasons) {
      lines.push(`- ${escapeMarkdownText(item.reason)}: ${item.count}`);
    }
  }

  lines.push("", "## キャッシュ・負荷制御・トークン観測", "");
  const cacheSummary =
    report.cacheStatuses.length > 0
      ? report.cacheStatuses
          .map((item) => `${escapeMarkdownText(item.reason)}: ${item.count}`)
          .join(", ")
      : "該当なし";
  const degradedSummary =
    report.degradedReasons.length > 0
      ? report.degradedReasons
          .map((item) => `${escapeMarkdownText(item.reason)}: ${item.count}`)
          .join(", ")
      : "該当なし";
  lines.push(`- キャッシュ内訳: ${cacheSummary}`);
  lines.push(`- 負荷制御による劣化内訳: ${degradedSummary}`);
  lines.push(
    `- トークン合計 (入力/出力/合計): ${report.totalPromptTokens} / ${report.totalOutputTokens} / ${report.totalTokens}`,
  );

  const f = report.funnel;
  const shareSummary =
    f.shareByChannel.length > 0
      ? f.shareByChannel
          .map((item) => `${escapeMarkdownText(item.reason)}: ${item.count}`)
          .join(", ")
      : "該当なし";
  lines.push(
    "",
    "## 課金・直接依頼・共有ファネル",
    "",
    `- 料金ページ表示 → Checkout 押下 → 同期完了: ${f.pricingViewed} → ${f.checkoutClicked} → ${f.stripeCheckoutSynced} (Portal: ${f.portalClicked}, 引き継ぎ発行/復元: ${f.syncCodeIssued}/${f.syncCodeRestored})`,
    `- 日次 AI 枠到達（ルールベース縮退）: ${f.quotaExceededCount}`,
    `- 直接依頼画面表示 → 送信操作 → メール送信完了: ${f.requestPageViewed} → ${f.requestSubmitted} → ${f.directRequestSent}`,
    `- 共有クリック: ${f.shareClicks} (${shareSummary})`,
    `- サンプル閲覧: ${f.samplePreviews} / さくっと版切替: ${f.intakeDepthQuickSwitches} / 詳細版切替: ${f.intakeDepthDetailedSwitches}`,
    `- 応援チップ（投げ銭）表示 → 決済押下 → 完了: ${f.tipPageViewed} → ${f.tipCheckoutClicked} → ${f.tipCompletedCount} (合計 ¥${f.tipCompletedTotalJpy.toLocaleString("ja-JP")})`,
  );

  lines.push("", "## ステップ別フリクション", "");
  if (report.stepFriction.length === 0) {
    lines.push("該当なし");
  } else {
    lines.push(
      "| ステップ | 自由入力開始 | 自由入力送信 | 1つ戻る | 最初からリセット |",
      "|:---|---:|---:|---:|---:|",
    );
    for (const s of report.stepFriction) {
      lines.push(
        `| ${escapeMarkdownText(s.step)} | ${s.customInputOpened} | ${s.customInputSubmitted} | ${s.stepBack} | ${s.sessionReset} |`,
      );
    }
  }

  lines.push("", "## 優先改善アクション提案", "");
  if (report.recommendations.length === 0) {
    lines.push("データ蓄積中（閾値を超える改善シグナルはまだありません）。");
  } else {
    for (const rec of report.recommendations) {
      lines.push(`- ${rec}`);
    }
  }

  return lines.join("\n");
}
