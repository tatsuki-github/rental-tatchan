import { isRecord } from "./shift-common.ts";

export type PlanTier = "free" | "plus";

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "incomplete"
  | "incomplete_expired"
  | "paused"
  | "none";

export interface PlanDefinition {
  readonly id: "free" | "rental-tatchan-plus-monthly";
  readonly name: string;
  readonly tagline: string;
  readonly priceJpy: number;
  readonly intervalLabel: string;
  readonly dailyAiLimit: number;
  readonly features: readonly string[];
}

export const FREE_DAILY_AI_LIMIT = 3;
export const PLUS_DAILY_AI_LIMIT = 50;

export const FREE_PLAN: PlanDefinition = {
  id: "free",
  name: "無料プラン",
  tagline: "まずは気軽に試したい方向け",
  priceJpy: 0,
  intervalLabel: "ずっと無料",
  dailyAiLimit: FREE_DAILY_AI_LIMIT,
  features: [
    "全4つの役割で使える選択式チャット（基本パターン作成はずっと無制限）",
    `AI での個別作成（Google Gemini）：1日 ${FREE_DAILY_AI_LIMIT} 回まで`,
    "回答のもとになった考え方・「たっちゃんのトリセツ」閲覧",
    "印刷 / PDF 保存・陸上メニューのカレンダー追加",
    "この端末への相談履歴保存（最初はオフ・希望時のみ）",
    "つらいときの安心案内・相談窓口はいつでも無料で表示",
  ],
};

export const PLUS_PLAN: PlanDefinition = {
  id: "rental-tatchan-plus-monthly",
  name: "レンタルたっちゃん Plus",
  tagline: "必要な月だけ使って、いつでも解約 OK",
  priceJpy: 480,
  intervalLabel: "月額（税込・1か月自動更新）",
  dailyAiLimit: PLUS_DAILY_AI_LIMIT,
  features: [
    `AI での個別作成（Google Gemini）：1日 ${PLUS_DAILY_AI_LIMIT} 回まで`,
    "4 つの役割で条件を変えて納得いくまで何度も相談・再作成",
    "専用の引き継ぎコードで別スマホ・パソコンでもプランを共有",
    "今後追加される新しい相談機能・知識拡張への優先利用",
    "最低利用期間なし・次回更新前にいつでも解約予約 OK",
  ],
};

export const CHECKOUT_TOS_MESSAGE =
  "私は[利用規約](https://rental.tatchan.app/terms)・[特定商取引法に基づく表記](https://rental.tatchan.app/tokutei)・[プライバシーポリシー](https://rental.tatchan.app/privacy)（月額自動更新・解約・返金条件）に同意します。";

export const ALLOWED_SUBSCRIPTION_STATUSES: ReadonlySet<string> = new Set([
  "active",
  "trialing",
  "past_due",
  "canceled",
  "unpaid",
  "incomplete",
  "incomplete_expired",
  "paused",
]);

export function normalizeStripeSubscriptionStatus(
  raw: string,
): Exclude<SubscriptionStatus, "none"> {
  if (ALLOWED_SUBSCRIPTION_STATUSES.has(raw)) {
    return raw as Exclude<SubscriptionStatus, "none">;
  }
  return "incomplete";
}

export function isEntitledStatus(status: SubscriptionStatus): boolean {
  return status === "active" || status === "trialing";
}

export function mapStripeStatusToPlanTier(
  status: SubscriptionStatus,
): PlanTier {
  return isEntitledStatus(status) ? "plus" : "free";
}

export function getDailyAiLimitForPlan(planTier: PlanTier): number {
  return planTier === "plus" ? PLUS_DAILY_AI_LIMIT : FREE_DAILY_AI_LIMIT;
}

export function formatJpy(amount: number): string {
  return `¥${amount.toLocaleString("ja-JP")}`;
}

export function isBillingCheckoutFlagEnabled(raw: string | undefined): boolean {
  return raw?.trim() === "true";
}

export function sanitizeReturnPath(
  raw: unknown,
  fallback = "/pricing",
): string {
  if (typeof raw !== "string") {
    return fallback;
  }
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    // biome-ignore lint/suspicious/noControlCharactersInRegex: Explicitly reject ASCII control characters in redirect paths.
    /[\x00-\x1f\x7f]/.test(trimmed) ||
    trimmed.length > 200
  ) {
    return fallback;
  }
  return trimmed;
}

export function isPlanTier(value: unknown): value is PlanTier {
  return value === "free" || value === "plus";
}

export interface AiUsageSummary {
  readonly used: number;
  readonly limit: number;
  readonly planTier: PlanTier;
}

export function isAiUsageSummary(value: unknown): value is AiUsageSummary {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.used === "number" &&
    Number.isInteger(value.used) &&
    Number.isFinite(value.used) &&
    value.used >= 0 &&
    typeof value.limit === "number" &&
    Number.isInteger(value.limit) &&
    Number.isFinite(value.limit) &&
    value.limit > 0 &&
    isPlanTier(value.planTier)
  );
}

export interface SubscriptionSummaryDto {
  readonly configured: boolean;
  readonly syncConfigured: boolean;
  readonly planTier: PlanTier;
  readonly status: SubscriptionStatus;
  readonly currentPeriodEnd: string | null;
  readonly cancelAtPeriodEnd: boolean;
  readonly dailyAiUsed: number | null;
  readonly dailyAiLimit: number;
}

export const DEFAULT_SUBSCRIPTION_SUMMARY: SubscriptionSummaryDto = {
  configured: false,
  syncConfigured: false,
  planTier: "free",
  status: "none",
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  dailyAiUsed: null,
  dailyAiLimit: FREE_DAILY_AI_LIMIT,
};

export function isSubscriptionSummaryDto(
  value: unknown,
): value is SubscriptionSummaryDto {
  if (!isRecord(value)) {
    return false;
  }
  const validStatus =
    value.status === "none" ||
    (typeof value.status === "string" &&
      ALLOWED_SUBSCRIPTION_STATUSES.has(value.status));
  return (
    typeof value.configured === "boolean" &&
    typeof value.syncConfigured === "boolean" &&
    isPlanTier(value.planTier) &&
    validStatus &&
    (value.currentPeriodEnd === null ||
      typeof value.currentPeriodEnd === "string") &&
    typeof value.cancelAtPeriodEnd === "boolean" &&
    (value.dailyAiUsed === null ||
      (typeof value.dailyAiUsed === "number" &&
        Number.isInteger(value.dailyAiUsed) &&
        value.dailyAiUsed >= 0)) &&
    typeof value.dailyAiLimit === "number" &&
    Number.isInteger(value.dailyAiLimit) &&
    value.dailyAiLimit >= 0
  );
}
