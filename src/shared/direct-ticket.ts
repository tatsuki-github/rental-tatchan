import { isOneOf, isRecord } from "./shift-common.ts";

export const DIRECT_TICKET_PRICE_JPY = 100;
export const DIRECT_TICKET_TTL_DAYS = 30;
export const MIN_TICKET_QUESTION_LENGTH = 5;
export const MAX_TICKET_QUESTION_LENGTH = 500;
export const MAX_TICKET_REPLY_LENGTH = 1000;

export const DIRECT_TICKET_TOPICS = [
  "running",
  "study",
  "automation",
  "other",
] as const;
export type DirectTicketTopic = (typeof DIRECT_TICKET_TOPICS)[number];

export const DIRECT_TICKET_REPLY_STYLES = [
  { value: "quick_conclusion", label: "結論をズバッと" },
  { value: "step_by_step", label: "手順で整理" },
  { value: "gentle_thoughts", label: "やさしく整理" },
] as const;

export type DirectTicketReplyStyle =
  (typeof DIRECT_TICKET_REPLY_STYLES)[number]["value"];
export const VALID_DIRECT_TICKET_REPLY_STYLES: readonly DirectTicketReplyStyle[] =
  DIRECT_TICKET_REPLY_STYLES.map((item) => item.value);

export const DIRECT_TICKET_REPLY_STYLE_LABELS: Readonly<
  Record<DirectTicketReplyStyle, string>
> = {
  quick_conclusion: "結論をズバッと",
  step_by_step: "手順で整理",
  gentle_thoughts: "やさしく整理",
};

export type DirectTicketStatus =
  | "pending_payment"
  | "open"
  | "replied"
  | "closed"
  | "refunded";

export const DIRECT_TICKET_STATUS_LABELS: Readonly<
  Record<DirectTicketStatus, string>
> = {
  pending_payment: "決済待ち",
  open: "返信待ち",
  replied: "返信あり",
  closed: "完了",
  refunded: "返金済み",
};

export const DIRECT_TICKET_PRODUCT_NAME =
  "たっちゃんBot 本人に直接聞く（1問1答・単発）";

export const DIRECT_TICKET_TOS_MESSAGE =
  "私は[利用規約](https://tatchan.app/terms)・[特定商取引法に基づく表記](https://tatchan.app/tokutei)・[プライバシーポリシー](https://tatchan.app/privacy)（単発 ¥100・自動更新なし・1問1答・作成から30日後に自動削除・対応不可またはシステム障害時は返金）に同意します。";

export const DIRECT_TICKET_SUBMIT_MESSAGE =
  "1回 ¥100（税込・単発・自動更新なし）／1問1答／通常2営業日以内にアプリ内返信／対応不可・システム障害時は全額返金／特定商取引法に基づく表記: tatchan.app/tokutei";

// 32 unambiguous characters (no 0/O/1/I) => zero modulo bias with & 31.
const TICKET_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TICKET_CODE_BODY_LENGTH = 8;
const TICKET_CODE_PREFIX = "DT";
const TICKET_CODE_NORMALIZED_RE = /^DT([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8})$/;

export interface DirectTicketDraftInput {
  readonly topic: DirectTicketTopic;
  readonly replyStyle: DirectTicketReplyStyle;
  readonly questionText: string;
}

export interface DirectTicketPublicDto {
  readonly id: string;
  readonly topic: DirectTicketTopic;
  readonly replyStyle: DirectTicketReplyStyle;
  readonly questionText: string;
  readonly replyText: string | null;
  readonly status: DirectTicketStatus;
  readonly createdAt: string;
  readonly paidAt: string | null;
  readonly repliedAt: string | null;
  readonly expiresAt: string;
}

export interface DirectTicketAdminDto extends DirectTicketPublicDto {
  readonly guestBound: boolean;
}

export interface DirectTicketConfigDto {
  readonly enabled: boolean;
}

export function isDirectChatFlagEnabled(raw: string | undefined): boolean {
  return raw?.trim() === "true";
}

function formatTicketCodeBody(body: string): string {
  return `${TICKET_CODE_PREFIX}-${body.slice(0, 4)}-${body.slice(4, 8)}`;
}

export function generateTicketCode(): string {
  const bytes = new Uint8Array(TICKET_CODE_BODY_LENGTH);
  crypto.getRandomValues(bytes);
  let body = "";
  for (const byte of bytes) {
    body += TICKET_CODE_ALPHABET[byte & 31];
  }
  return formatTicketCodeBody(body);
}

export function normalizeTicketCode(raw: string): string | null {
  const compact = raw
    .trim()
    .toUpperCase()
    .replace(/[\s\-_]+/g, "");
  const match = TICKET_CODE_NORMALIZED_RE.exec(compact);
  if (!match?.[1]) {
    return null;
  }
  return formatTicketCodeBody(match[1]);
}

function countChars(text: string): number {
  return Array.from(text).length;
}

function sanitizeMultilineText(raw: string): string {
  const normalized = raw.replace(/\r\n?/g, "\n");
  let out = "";
  for (const ch of normalized) {
    const code = ch.charCodeAt(0);
    const isControl =
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f;
    if (!isControl) {
      out += ch;
    }
  }
  return out.trim();
}

export function validateDirectTicketDraft(
  raw: unknown,
):
  | { readonly ok: true; readonly data: DirectTicketDraftInput }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["入力形式が正しくありません。"] };
  }

  const errors: string[] = [];

  const topic: unknown = raw.topic ?? "other";
  if (!isOneOf(topic, DIRECT_TICKET_TOPICS)) {
    errors.push("相談テーマの形式が正しくありません。");
  }

  const replyStyle: unknown = raw.replyStyle ?? "quick_conclusion";
  if (!isOneOf(replyStyle, VALID_DIRECT_TICKET_REPLY_STYLES)) {
    errors.push("返し方の選択が正しくありません。");
  }

  const questionRaw =
    typeof raw.questionText === "string"
      ? sanitizeMultilineText(raw.questionText)
      : "";
  const questionLen = countChars(questionRaw);
  if (questionLen < MIN_TICKET_QUESTION_LENGTH) {
    errors.push(
      `質問内容は${MIN_TICKET_QUESTION_LENGTH}文字以上で入力してください。`,
    );
  } else if (questionLen > MAX_TICKET_QUESTION_LENGTH) {
    errors.push(
      `質問内容は${MAX_TICKET_QUESTION_LENGTH}文字以内で入力してください。`,
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      topic: topic as DirectTicketTopic,
      replyStyle: replyStyle as DirectTicketReplyStyle,
      questionText: questionRaw,
    },
  };
}

export function validateDirectTicketReply(
  raw: unknown,
):
  | { readonly ok: true; readonly replyText: string }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (!isRecord(raw) || typeof raw.replyText !== "string") {
    return { ok: false, errors: ["返信文を入力してください。"] };
  }
  const cleaned = sanitizeMultilineText(raw.replyText);
  const len = countChars(cleaned);
  if (len === 0) {
    return { ok: false, errors: ["返信文を入力してください。"] };
  }
  if (len > MAX_TICKET_REPLY_LENGTH) {
    return {
      ok: false,
      errors: [
        `返信文は${MAX_TICKET_REPLY_LENGTH}文字以内で入力してください。`,
      ],
    };
  }
  return { ok: true, replyText: cleaned };
}

export function isDirectTicketConfigDto(
  value: unknown,
): value is DirectTicketConfigDto {
  return isRecord(value) && typeof value.enabled === "boolean";
}
