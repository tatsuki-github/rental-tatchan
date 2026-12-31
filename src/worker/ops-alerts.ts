import {
  type SubscriptionStatus,
  normalizeStripeSubscriptionStatus,
} from "../shared/billing.ts";
import { sanitizeHeaderValue } from "../shared/direct-request.ts";
import { type SendEmailBindingLike, escapeHtml } from "./contact-mailer.ts";

export type OpsAlertKind =
  | "stripe_checkout_synced"
  | "stripe_subscription_deleted"
  | "stripe_invoice_payment_failed"
  | "stripe_tip_completed"
  | "stripe_pass_completed"
  | "stripe_direct_ticket_paid";

export interface OpsAlertPayload {
  readonly kind: OpsAlertKind;
  readonly status: SubscriptionStatus | "unknown";
  readonly amountJpy?: number;
  readonly cheerTag?: string;
  readonly occurredAtIso?: string;
}

const ALERT_TIMEOUT_MS = 4_000;

const ALERT_COPY: Readonly<
  Record<OpsAlertKind, { readonly label: string; readonly summary: string }>
> = {
  stripe_checkout_synced: {
    label: "新規契約同期（Plus）",
    summary:
      "Stripe Checkout の Webhook を正常に受信し、Plus プランの契約状態を D1 に同期しました。",
  },
  stripe_subscription_deleted: {
    label: "契約終了・解約同期",
    summary:
      "サブスクリプションの終了・解約 Webhook を受信し、D1 の契約状態を更新しました。",
  },
  stripe_invoice_payment_failed: {
    label: "支払い失敗（要確認）",
    summary:
      "請求の支払い失敗（invoice.payment_failed）Webhook を受信しました。Stripe ダッシュボードで状況をご確認ください。",
  },
  stripe_tip_completed: {
    label: "応援チップ（投げ銭）受信",
    summary:
      "単発の応援チップ決済 Webhook を受信し、匿名の記録を D1（tip_events）へ保存しました。",
  },
  stripe_pass_completed: {
    label: "30日パス（買い切り）購入",
    summary:
      "Plus 30日パス（自動更新なし）の決済 Webhook を受信し、有効期限を D1（plus_passes）へ反映しました。",
  },
  stripe_direct_ticket_paid: {
    label: "本人に直接相談（¥100）受付",
    summary:
      "直接相談チケット（1問1答・¥100）の決済 Webhook を受信しました。管理画面（https://rental.tatchan.app/admin）から内容を確認・返信してください。",
  },
};

function sanitizeAlertStatus(
  rawStatus: string,
): SubscriptionStatus | "unknown" {
  const cleaned = sanitizeHeaderValue(rawStatus).toLowerCase();
  if (cleaned === "none" || cleaned === "unknown") {
    return cleaned;
  }
  return normalizeStripeSubscriptionStatus(cleaned);
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("OPS_ALERT_TIMEOUT"));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/**
 * Builds a strictly zero-PII operations email (no customer email, name, card, or Stripe IDs).
 */
export function buildOpsAlertEmailContent(alert: OpsAlertPayload): {
  readonly subject: string;
  readonly text: string;
  readonly html: string;
} {
  if (!Object.hasOwn(ALERT_COPY, alert.kind)) {
    throw new Error("INVALID_OPS_ALERT_KIND");
  }
  const copy = ALERT_COPY[alert.kind];
  const safeStatus = sanitizeAlertStatus(alert.status);
  const occurredAt = sanitizeHeaderValue(
    alert.occurredAtIso ?? new Date().toISOString(),
  );
  const safeAmount =
    typeof alert.amountJpy === "number" &&
    Number.isInteger(alert.amountJpy) &&
    alert.amountJpy > 0
      ? `¥${alert.amountJpy.toLocaleString("ja-JP")}`
      : null;
  const safeCheerTag =
    typeof alert.cheerTag === "string" && /^[a-z_]{1,32}$/.test(alert.cheerTag)
      ? alert.cheerTag
      : null;
  const subject = sanitizeHeaderValue(
    safeAmount
      ? `【レンタルたっちゃん運用通知】${copy.label} (${safeAmount})`
      : `【レンタルたっちゃん運用通知】${copy.label} (${safeStatus})`,
  );

  const text = [
    copy.summary,
    "",
    `イベント: ${alert.kind}`,
    `ステータス: ${safeStatus}`,
    ...(safeAmount ? [`金額: ${safeAmount}`] : []),
    ...(safeCheerTag ? [`ひとこと区分: ${safeCheerTag}`] : []),
    `時刻 (UTC): ${occurredAt}`,
    "",
    "※ この通知には顧客の氏名・メールアドレス・決済情報・IDは含まれていません。",
    "確認先: https://dashboard.stripe.com/",
  ].join("\n");

  const html = [
    '<div style="font-family:system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.6;">',
    `<p><strong>${escapeHtml(copy.label)}</strong></p>`,
    `<p>${escapeHtml(copy.summary)}</p>`,
    '<table style="border-collapse:collapse;margin:12px 0;">',
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">イベント</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(alert.kind)}</td></tr>`,
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">ステータス</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(safeStatus)}</td></tr>`,
    ...(safeAmount
      ? [
          `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">金額</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(safeAmount)}</td></tr>`,
        ]
      : []),
    ...(safeCheerTag
      ? [
          `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">ひとこと区分</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(safeCheerTag)}</td></tr>`,
        ]
      : []),
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">時刻 (UTC)</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(occurredAt)}</td></tr>`,
    "</table>",
    '<p style="font-size:12px;color:#475569;">※ この通知には顧客の氏名・メールアドレス・決済情報・IDは含まれていません。</p>',
    "</div>",
  ].join("\n");

  return { subject, text, html };
}

export function createOpsAlertSender(params: {
  readonly binding: SendEmailBindingLike;
  readonly fromAddress: string;
  readonly toAddress: string;
  readonly timeoutMs?: number;
}): (alert: OpsAlertPayload) => Promise<void> {
  const safeFrom = sanitizeHeaderValue(params.fromAddress);
  const safeTo = sanitizeHeaderValue(params.toAddress);
  const timeoutMs = params.timeoutMs ?? ALERT_TIMEOUT_MS;

  return async (alert: OpsAlertPayload): Promise<void> => {
    try {
      const content = buildOpsAlertEmailContent(alert);
      await withTimeout(
        params.binding.send({
          from: safeFrom,
          to: safeTo,
          replyTo: safeFrom,
          subject: content.subject,
          text: content.text,
          html: content.html,
        }),
        timeoutMs,
      );
    } catch (err: unknown) {
      console.warn(
        JSON.stringify({
          event: "ops_alert_email_failed",
          kind: Object.hasOwn(ALERT_COPY, alert.kind) ? alert.kind : "unknown",
          errorName: err instanceof Error ? err.name : "UnknownError",
        }),
      );
    }
  };
}
