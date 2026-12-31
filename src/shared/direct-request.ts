import { stripInvisibleAndControlChars } from "./knowledge-context.ts";
import { isHighDistressContext } from "./life-counselor.ts";
import { type ValidationResult, isOneOf, isRecord } from "./shift-common.ts";
import type { ShiftRoleId } from "./shifts.ts";

export type DirectRequestKind =
  | "coaching"
  | "tutoring"
  | "automation"
  | "life_talk"
  | "general"
  | "legal_disclosure";

export type PreferredContactFormat = "email_async" | "online_30min" | "quote";

export interface DirectRequestInput {
  readonly name: string;
  readonly replyEmail: string;
  readonly roleId: ShiftRoleId | null;
  readonly kind: DirectRequestKind;
  readonly preferredFormat: PreferredContactFormat;
  readonly summary: string;
  readonly message: string;
  readonly idempotencyKey: string;
  readonly website: string;
}

export interface DirectRequestPrefill {
  readonly roleId: ShiftRoleId | null;
  readonly kind: DirectRequestKind;
  readonly summary: string;
}

export const DIRECT_REQUEST_KINDS: readonly {
  readonly value: DirectRequestKind;
  readonly label: string;
}[] = [
  { value: "coaching", label: "陸上・練習メニュー相談" },
  { value: "tutoring", label: "学習・家庭教師相談" },
  { value: "automation", label: "仕組み化・AI自動化依頼" },
  { value: "life_talk", label: "対話・頭の中整理" },
  { value: "general", label: "その他のお問い合わせ" },
  { value: "legal_disclosure", label: "運営者情報の開示請求（特商法）" },
];

export interface DirectRequestMenu {
  readonly id: string;
  readonly title: string;
  readonly roleId: ShiftRoleId;
  readonly kind: DirectRequestKind;
  readonly estimateNote: string;
  readonly exampleCase: string;
  readonly description: string;
  readonly starterMessage: string;
}

export const DIRECT_REQUEST_MENUS: readonly DirectRequestMenu[] = [
  {
    id: "menu-coaching",
    title: "練習メニュー添削・相談",
    roleId: "running-coach",
    kind: "coaching",
    estimateNote: "事前相談無料・個別実施時はお見積り",
    exampleCase: "例: 10kmレース前2週間のメニュー添削と当日のペース配分確認",
    description:
      "目標レースや今の疲労感に合わせたメニュー見直し・継続ペースの相談。",
    starterMessage:
      "目標レースと今の週間練習ペースを踏まえて、メニューの添削・見直しを相談したいです。",
  },
  {
    id: "menu-tutoring",
    title: "学習・家庭教師スポット相談",
    roleId: "whyly-tutor",
    kind: "tutoring",
    estimateNote: "事前相談無料・個別実施時はお見積り",
    exampleCase: "例: 一次関数や英語長文のつまずき箇所を1回で整理",
    description: "つまずきやすい単元の整理や、自宅学習の進め方づくり。",
    starterMessage:
      "つまずきやすい単元と学習の進め方について、一度相談したいです。",
  },
  {
    id: "menu-automation",
    title: "手作業の省力化・ミニ仕組みづくり",
    roleId: "automation-engineer",
    kind: "automation",
    estimateNote: "事前相談無料・個別実施時はお見積り",
    exampleCase:
      "例: 名簿・出欠の集計をスプレッドシート1枚＋簡単フォームに整理",
    description: "手作業の整理から、試せる小さな仕組みづくり・AI活用まで。",
    starterMessage:
      "今の手作業の流れを整理して、かんたんに自動化できるか相談したいです。",
  },
];

export const PREFERRED_CONTACT_FORMATS: readonly {
  readonly value: PreferredContactFormat;
  readonly label: string;
}[] = [
  { value: "email_async", label: "まずはメールで相談" },
  { value: "online_30min", label: "オンライン 30分壁打ち希望" },
  { value: "quote", label: "対応可否・お見積り確認" },
];

const VALID_KINDS: readonly DirectRequestKind[] = DIRECT_REQUEST_KINDS.map(
  (item) => item.value,
);
const VALID_FORMATS: readonly PreferredContactFormat[] =
  PREFERRED_CONTACT_FORMATS.map((item) => item.value);
const VALID_ROLE_IDS: readonly ShiftRoleId[] = [
  "running-coach",
  "whyly-tutor",
  "automation-engineer",
  "life-counselor",
];

export const MAX_DIRECT_REQUEST_NAME_LENGTH = 80;
export const MAX_DIRECT_REQUEST_EMAIL_LENGTH = 254;
export const MAX_DIRECT_REQUEST_SUMMARY_LENGTH = 1500;
export const MIN_DIRECT_REQUEST_MESSAGE_LENGTH = 10;
export const MAX_DIRECT_REQUEST_MESSAGE_LENGTH = 2000;
export const MAX_DIRECT_REQUEST_BYTES = 8 * 1024;

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_LOCAL_PART_RE = /^[^\s@,;<>()[\]\\"]{1,64}$/;
const EMAIL_DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export function roleIdToRequestKind(
  roleId: ShiftRoleId | null,
): DirectRequestKind {
  switch (roleId) {
    case "running-coach":
      return "coaching";
    case "whyly-tutor":
      return "tutoring";
    case "automation-engineer":
      return "automation";
    case "life-counselor":
      return "life_talk";
    case null:
      return "general";
    default: {
      const exhaustiveCheck: never = roleId;
      return exhaustiveCheck;
    }
  }
}

export function sanitizeHeaderValue(raw: string): string {
  return stripInvisibleAndControlChars(raw)
    .replace(/[\r\n]+/g, " ")
    .trim();
}

function sanitizeMultilineValue(raw: string): string {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  return normalized
    .split("\n")
    .map((line) => stripInvisibleAndControlChars(line))
    .join("\n")
    .trim();
}

export function isValidReplyEmail(raw: string): boolean {
  if (raw.length === 0 || raw.length > MAX_DIRECT_REQUEST_EMAIL_LENGTH) {
    return false;
  }
  // biome-ignore lint/suspicious/noControlCharactersInRegex: Explicitly reject CRLF and ASCII control characters to prevent header injection.
  if (/[\r\n\x00-\x1f\x7f]/.test(raw)) {
    return false;
  }
  if (stripInvisibleAndControlChars(raw) !== raw) {
    return false;
  }
  const parts = raw.split("@");
  if (parts.length !== 2) {
    return false;
  }
  const [localPart, domain] = parts;
  if (!localPart || !domain || !EMAIL_LOCAL_PART_RE.test(localPart)) {
    return false;
  }
  if (
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..")
  ) {
    return false;
  }
  const labels = domain.split(".");
  if (labels.length < 2) {
    return false;
  }
  const tld = labels[labels.length - 1];
  if (!tld || tld.length < 2) {
    return false;
  }
  return labels.every((label) => EMAIL_DOMAIN_LABEL_RE.test(label));
}

export function shouldFlagDirectRequestDistress(params: {
  readonly roleId: ShiftRoleId | null;
  readonly kind: DirectRequestKind;
  readonly summary: string;
  readonly message: string;
}): boolean {
  if (params.roleId !== "life-counselor" && params.kind !== "life_talk") {
    return false;
  }
  return isHighDistressContext({
    topic: "purpose",
    emotionalLoad: "stuck",
    currentWorry: params.summary,
    note: params.message,
  });
}

export function getDirectRequestKindLabel(kind: DirectRequestKind): string {
  return (
    DIRECT_REQUEST_KINDS.find((item) => item.value === kind)?.label ??
    "その他のお問い合わせ"
  );
}

export function getPreferredFormatLabel(
  format: PreferredContactFormat,
): string {
  return (
    PREFERRED_CONTACT_FORMATS.find((item) => item.value === format)?.label ??
    "まずはメールで相談"
  );
}

export function validateDirectRequest(
  raw: unknown,
): ValidationResult<DirectRequestInput> {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["入力形式が正しくありません。"] };
  }

  const errors: string[] = [];

  const rawName = typeof raw.name === "string" ? raw.name : "";
  const name = sanitizeHeaderValue(rawName);
  if (
    rawName.length > MAX_DIRECT_REQUEST_NAME_LENGTH * 2 ||
    name.length === 0 ||
    name.length > MAX_DIRECT_REQUEST_NAME_LENGTH
  ) {
    errors.push(
      `お名前は1〜${MAX_DIRECT_REQUEST_NAME_LENGTH}文字で入力してください。`,
    );
  }

  const rawEmail =
    typeof raw.replyEmail === "string" ? raw.replyEmail.trim() : "";
  if (!isValidReplyEmail(rawEmail)) {
    errors.push("有効な返信用メールアドレスを入力してください。");
  }

  let roleId: ShiftRoleId | null = null;
  if (raw.roleId !== undefined && raw.roleId !== null && raw.roleId !== "") {
    if (isOneOf(raw.roleId, VALID_ROLE_IDS)) {
      roleId = raw.roleId;
    } else {
      errors.push("シフト種別が正しくありません。");
    }
  }

  if (!isOneOf(raw.kind, VALID_KINDS)) {
    errors.push("ご依頼の種別を選択してください。");
  }

  if (!isOneOf(raw.preferredFormat, VALID_FORMATS)) {
    errors.push("希望する相談形式を選択してください。");
  }

  const rawSummary = typeof raw.summary === "string" ? raw.summary : "";
  const summary = sanitizeMultilineValue(rawSummary);
  if (
    rawSummary.length > MAX_DIRECT_REQUEST_SUMMARY_LENGTH * 2 ||
    summary.length > MAX_DIRECT_REQUEST_SUMMARY_LENGTH
  ) {
    errors.push(
      `相談メモは${MAX_DIRECT_REQUEST_SUMMARY_LENGTH}文字以内にしてください。`,
    );
  }

  const rawMessage = typeof raw.message === "string" ? raw.message : "";
  const message = sanitizeMultilineValue(rawMessage);
  if (
    rawMessage.length > MAX_DIRECT_REQUEST_MESSAGE_LENGTH * 2 ||
    message.length < MIN_DIRECT_REQUEST_MESSAGE_LENGTH ||
    message.length > MAX_DIRECT_REQUEST_MESSAGE_LENGTH
  ) {
    errors.push(
      `相談内容は${MIN_DIRECT_REQUEST_MESSAGE_LENGTH}〜${MAX_DIRECT_REQUEST_MESSAGE_LENGTH}文字で入力してください。`,
    );
  }

  const rawIdempotencyKey =
    typeof raw.idempotencyKey === "string" ? raw.idempotencyKey.trim() : "";
  if (!UUID_V4_RE.test(rawIdempotencyKey)) {
    errors.push(
      "送信識別子が正しくありません。画面を再読み込みしてお試しください。",
    );
  }

  const website = typeof raw.website === "string" ? raw.website.trim() : "";

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      name,
      replyEmail: rawEmail.toLowerCase(),
      roleId,
      kind: raw.kind as DirectRequestKind,
      preferredFormat: raw.preferredFormat as PreferredContactFormat,
      summary,
      message,
      idempotencyKey: rawIdempotencyKey.toLowerCase(),
      website,
    },
  };
}
