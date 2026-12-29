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
    "全4シフトの選択式ガイドチャット体験（ルールベース生成はずっと無制限）",
    `Gemini AI パーソナライズ生成：1日 ${FREE_DAILY_AI_LIMIT} 回まで`,
    "判断基準（根拠チップ）・「たっちゃんのトリセツ」閲覧",
    "印刷 / PDF 保存・陸上メニュー .ics カレンダー出力",
    "端末ローカル履歴（初期値オフ・opt-in）",
    "高負荷時の安全案内・専門窓口は常に無料表示",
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
    `Gemini AI パーソナライズ生成：1日 ${PLUS_DAILY_AI_LIMIT} 回まで`,
    "4 シフトの条件を変えて納得いくまで何度も壁打ち・再生成",
    "80bit 引き継ぎコードで別スマホ・PC でもプランを共有",
    "今後の RAG / 拡張機能への優先アクセス",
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
