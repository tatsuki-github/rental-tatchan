import type { AiUsageSummary } from "./billing.ts";
import { isBoundedNonEmptyString, isOneOf, isRecord } from "./shift-common.ts";

export const BOT_NAME = "tatchan-bot";
export const BOT_DISPLAY_NAME = "たっちゃんBot";
export const BOT_CANONICAL_ORIGIN = "https://tatchan.app";
export const MAX_BOT_QUESTION_LENGTH = 400;
export const MAX_BOT_HISTORY_MESSAGES = 8; // Up to 4 user+assistant turns
export const MAX_BOT_TURN_TEXT_LENGTH = 600;
export const MAX_BOT_ANSWER_LENGTH = 1600;
export const MAX_BOT_FOLLOW_UPS = 3;

export type BotConfidence = "high" | "medium" | "none";
export type BotSourceKind =
  | "principle"
  | "experience"
  | "constraint"
  | "knowledge";

export interface BotSourceItem {
  readonly id: string;
  readonly kind: BotSourceKind;
  readonly label: string;
  readonly content: string;
}

export interface BotConversationTurn {
  readonly role: "user" | "assistant";
  readonly text: string;
}

export interface BotChatRequest {
  readonly question: string;
  readonly history: readonly BotConversationTurn[];
}

export interface BotAnswerPayload {
  readonly answer: string;
  readonly confidence: BotConfidence;
  readonly followUpQuestions: readonly string[];
}

export interface BotChatResponse extends BotAnswerPayload {
  readonly mode: "ai" | "rule_based";
  readonly sources: readonly BotSourceItem[];
  readonly quotaExceeded?: boolean;
  readonly aiUsage?: AiUsageSummary;
  readonly generatedAt: string;
}

export const BOT_STARTER_QUESTIONS: readonly string[] = [
  "たっちゃんってどんな人で、何を大事にしている？",
  "AIや仕組み化はどんな考え方で使っている？",
  "ツールを増やさずラクにするコツを教えて",
  "ランニングや練習で意識していることは？",
  "迷ったときや行き詰まったときどう決める？",
];

const DEFAULT_NO_INFO_FOLLOW_UPS: readonly string[] = [
  "AIや仕組み化はどんな考え方で使っている？",
  "ランニングや練習で意識していることは？",
  "たっちゃんってどんな人で、何を大事にしている？",
];

const VALID_CONFIDENCES: readonly BotConfidence[] = ["high", "medium", "none"];
const VALID_ROLES: readonly ("user" | "assistant")[] = ["user", "assistant"];

function sanitizePlainText(raw: string): string {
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

function countChars(text: string): number {
  return Array.from(text).length;
}

function clampChars(text: string, max: number): string {
  return Array.from(text).slice(0, max).join("");
}

export function validateBotChatRequest(
  raw: unknown,
):
  | { readonly ok: true; readonly data: BotChatRequest }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["リクエストの形式が正しくありません。"] };
  }

  const question =
    typeof raw.question === "string" ? sanitizePlainText(raw.question) : "";
  const qLen = countChars(question);
  if (qLen === 0) {
    return { ok: false, errors: ["質問を入力してください。"] };
  }
  if (qLen > MAX_BOT_QUESTION_LENGTH) {
    return {
      ok: false,
      errors: [`質問は${MAX_BOT_QUESTION_LENGTH}文字以内で入力してください。`],
    };
  }

  const history: BotConversationTurn[] = [];
  if (raw.history !== undefined) {
    if (!Array.isArray(raw.history)) {
      return { ok: false, errors: ["会話履歴の形式が正しくありません。"] };
    }
    const recent = raw.history.slice(-MAX_BOT_HISTORY_MESSAGES);
    for (const item of recent) {
      if (!isRecord(item) || !isOneOf(item.role, VALID_ROLES)) {
        continue;
      }
      const text =
        typeof item.text === "string"
          ? clampChars(sanitizePlainText(item.text), MAX_BOT_TURN_TEXT_LENGTH)
          : "";
      if (text.length > 0) {
        history.push({ role: item.role, text });
      }
    }
  }

  return { ok: true, data: { question, history } };
}

export function isBotAnswerPayload(value: unknown): value is BotAnswerPayload {
  if (!isRecord(value)) {
    return false;
  }
  if (!isBoundedNonEmptyString(value.answer, MAX_BOT_ANSWER_LENGTH)) {
    return false;
  }
  if (!isOneOf(value.confidence, VALID_CONFIDENCES)) {
    return false;
  }
  if (
    !Array.isArray(value.followUpQuestions) ||
    value.followUpQuestions.length > MAX_BOT_FOLLOW_UPS
  ) {
    return false;
  }
  return value.followUpQuestions.every((item) =>
    isBoundedNonEmptyString(item, 120),
  );
}

export function buildNoInfoBotAnswer(question: string): BotAnswerPayload {
  const short = clampChars(question.trim(), 40);
  return {
    answer: `正直なところ、「${short}」については今公開しているたっちゃんの情報の中に見当たらないので、断言できないんですよね。\n推測で答えないようにしているので、別の角度（仕組み化・AI活用・ランニング・考え方や価値観など）から聞いてもらえると助かります。`,
    confidence: "none",
    followUpQuestions: DEFAULT_NO_INFO_FOLLOW_UPS,
  };
}

export function buildRuleBasedBotAnswer(
  question: string,
  sources: readonly BotSourceItem[],
): BotAnswerPayload {
  if (sources.length === 0) {
    return buildNoInfoBotAnswer(question);
  }

  const top = sources.slice(0, 3);
  const bullets = top.map((item) => `・${item.content}`).join("\n");
  return {
    answer: `公開しているたっちゃんの情報から近いところをピックアップしました。\n\n${bullets}\n\nもう少し別の角度で知りたければ、下の質問も押してみてください。`,
    confidence: top.length >= 2 ? "high" : "medium",
    followUpQuestions: DEFAULT_NO_INFO_FOLLOW_UPS,
  };
}

export function isBotChatResponse(value: unknown): value is BotChatResponse {
  if (!isRecord(value)) {
    return false;
  }
  if (!isBotAnswerPayload(value)) {
    return false;
  }
  if (value.mode !== "ai" && value.mode !== "rule_based") {
    return false;
  }
  if (!Array.isArray(value.sources)) {
    return false;
  }
  return (
    typeof value.generatedAt === "string" &&
    value.sources.every(
      (s) =>
        isRecord(s) &&
        typeof s.id === "string" &&
        typeof s.label === "string" &&
        typeof s.content === "string",
    )
  );
}

export function buildBotShareUrl(origin?: string): string {
  if (!origin) {
    return `${BOT_CANONICAL_ORIGIN}/`;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return `${parsed.origin}/`;
    }
  } catch {
    // Fall back to canonical origin.
  }
  return `${BOT_CANONICAL_ORIGIN}/`;
}

export function buildBotShareText(): string {
  return "たっちゃん本人の公開情報から根拠付きで答えてくれる「たっちゃんBot」を試してみました。分からないことは正直に分からないと返してくれます。 #たっちゃんBot";
}
