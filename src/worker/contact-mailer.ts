import {
  type DirectRequestInput,
  getDirectRequestKindLabel,
  getPreferredFormatLabel,
  sanitizeHeaderValue,
} from "../shared/direct-request.ts";
import { SHIFT_ROLES, findShiftRoleById } from "../shared/shifts.ts";

export interface SendEmailPayload {
  readonly from: string;
  readonly to: string;
  readonly replyTo: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

export interface SendEmailBindingLike {
  send(message: SendEmailPayload): Promise<{ readonly messageId?: string }>;
}

export interface ContactMailer {
  send(params: {
    readonly input: DirectRequestInput;
    readonly referenceId: string;
    readonly highDistress: boolean;
  }): Promise<{ readonly messageId?: string }>;
}

const MAILER_TIMEOUT_MS = 10_000;

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatTextParagraphsAsHtml(text: string): string {
  return escapeHtml(text).replaceAll("\n", "<br>");
}

export function buildDirectRequestEmailContent(params: {
  readonly input: DirectRequestInput;
  readonly referenceId: string;
  readonly highDistress: boolean;
  readonly receivedAtIso?: string;
}): {
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  readonly replyTo: string;
} {
  const { input, referenceId, highDistress } = params;
  const receivedAt = params.receivedAtIso ?? new Date().toISOString();
  const kindLabel = getDirectRequestKindLabel(input.kind);
  const formatLabel = getPreferredFormatLabel(input.preferredFormat);
  const roleTitle =
    findShiftRoleById(SHIFT_ROLES, input.roleId)?.title ?? "指定なし";

  const safeName = sanitizeHeaderValue(input.name);
  const safeReplyTo = sanitizeHeaderValue(input.replyEmail);
  const safeRef = sanitizeHeaderValue(referenceId);
  const distressTag = highDistress ? "[要配慮]" : "";
  const subject = sanitizeHeaderValue(
    `【レンタルたっちゃん依頼】${distressTag}[${kindLabel}] ${roleTitle} (${safeRef})`,
  );

  const lines = [
    "レンタルたっちゃん「本人に直接依頼する」から新しい依頼が届きました。",
    "",
    ...(highDistress
      ? [
          "※ 高負荷・要配慮キーワードが含まれています。返信前に専門窓口案内と丁寧なトーンを確認してください。",
          "",
        ]
      : []),
    `受付番号: ${safeRef}`,
    `受付日時 (UTC): ${receivedAt}`,
    `お名前: ${safeName}`,
    `返信用メール: ${safeReplyTo}`,
    `シフト: ${roleTitle}`,
    `種別: ${kindLabel}`,
    `希望形式: ${formatLabel}`,
    "",
    "--- 相談内容 ---",
    input.message,
  ];

  if (input.summary.length > 0) {
    lines.push(
      "",
      "--- 相談サマリー（AI画面からの引き継ぎ） ---",
      input.summary,
    );
  }

  const text = lines.join("\n");

  const html = [
    '<div style="font-family:system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.6;">',
    "<p>レンタルたっちゃん「本人に直接依頼する」から新しい依頼が届きました。</p>",
    ...(highDistress
      ? [
          '<p style="padding:10px 12px;background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;color:#78350f;"><strong>※ 要配慮フラグ:</strong> 高負荷キーワードが含まれています。丁寧なトーンと専門窓口案内をご確認のうえ返信してください。</p>',
        ]
      : []),
    '<table style="border-collapse:collapse;width:100%;max-width:600px;margin:12px 0;">',
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">受付番号</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(safeRef)}</td></tr>`,
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">受付日時 (UTC)</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(receivedAt)}</td></tr>`,
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">お名前</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(safeName)}</td></tr>`,
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">返信用メール</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(safeReplyTo)}</td></tr>`,
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">シフト</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(roleTitle)}</td></tr>`,
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">種別</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(kindLabel)}</td></tr>`,
    `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;">希望形式</th><td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(formatLabel)}</td></tr>`,
    "</table>",
    '<h2 style="font-size:14px;margin:16px 0 6px;">相談内容</h2>',
    `<div style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">${formatTextParagraphsAsHtml(input.message)}</div>`,
    ...(input.summary.length > 0
      ? [
          '<h2 style="font-size:14px;margin:16px 0 6px;">相談サマリー（AI画面からの引き継ぎ）</h2>',
          `<div style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">${formatTextParagraphsAsHtml(input.summary)}</div>`,
        ]
      : []),
    "</div>",
  ].join("\n");

  return { subject, text, html, replyTo: safeReplyTo };
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("MAILER_TIMEOUT"));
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

export function createCloudflareContactMailer(params: {
  readonly binding: SendEmailBindingLike;
  readonly fromAddress: string;
  readonly toAddress: string;
  readonly timeoutMs?: number;
}): ContactMailer {
  const safeFrom = sanitizeHeaderValue(params.fromAddress);
  const safeTo = sanitizeHeaderValue(params.toAddress);
  const timeoutMs = params.timeoutMs ?? MAILER_TIMEOUT_MS;

  return {
    async send({ input, referenceId, highDistress }) {
      const content = buildDirectRequestEmailContent({
        input,
        referenceId,
        highDistress,
      });
      return withTimeout(
        params.binding.send({
          from: safeFrom,
          to: safeTo,
          replyTo: content.replyTo,
          subject: content.subject,
          text: content.text,
          html: content.html,
        }),
        timeoutMs,
      );
    },
  };
}
