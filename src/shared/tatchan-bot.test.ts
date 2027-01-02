import { describe, expect, it } from "vitest";
import {
  MAX_BOT_HISTORY_MESSAGES,
  MAX_BOT_QUESTION_LENGTH,
  buildBotShareText,
  buildBotShareUrl,
  buildNoInfoBotAnswer,
  buildRuleBasedBotAnswer,
  isBotAnswerPayload,
  validateBotChatRequest,
} from "./tatchan-bot.ts";

describe("tatchan-bot shared domain", () => {
  it("validates questions and clamps recent history safely", () => {
    const ok = validateBotChatRequest({
      question: "AIをどう使っていますか？",
      history: Array.from({ length: 12 }, (_, i) => ({
        role: i % 2 === 0 ? "user" : "assistant",
        text: `turn-${i}`,
      })),
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.history).toHaveLength(MAX_BOT_HISTORY_MESSAGES);
    }

    expect(validateBotChatRequest({ question: "   " }).ok).toBe(false);
    expect(
      validateBotChatRequest({
        question: "あ".repeat(MAX_BOT_QUESTION_LENGTH + 1),
      }).ok,
    ).toBe(false);
    expect(validateBotChatRequest({ question: "hi", history: "bad" }).ok).toBe(
      false,
    );
  });

  it("returns honest unknown answer when zero sources match", () => {
    const none = buildNoInfoBotAnswer("好きな映画は？");
    expect(none.confidence).toBe("none");
    expect(none.answer).toContain("見当たらない");
    expect(buildRuleBasedBotAnswer("好きな映画は？", []).confidence).toBe(
      "none",
    );
  });

  it("builds excerpt fallback answer and public-safe share URL", () => {
    const reply = buildRuleBasedBotAnswer("AI", [
      {
        id: "mem-core-002",
        kind: "principle",
        label: "考え方・判断軸",
        content: "AIは余白をつくる道具として使う。",
      },
      {
        id: "mem-core-003",
        kind: "principle",
        label: "考え方・判断軸",
        content: "小さく作って試す。",
      },
    ]);
    expect(reply.confidence).toBe("high");
    expect(reply.answer).toContain("余白をつくる道具");
    expect(isBotAnswerPayload(reply)).toBe(true);

    expect(buildBotShareUrl("https://tatchan.app/some/path?q=secret")).toBe(
      "https://tatchan.app/",
    );
    expect(buildBotShareText()).toContain("#たっちゃんBot");
  });
});
