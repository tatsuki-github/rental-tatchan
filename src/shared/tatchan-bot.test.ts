import { describe, expect, it } from "vitest";
import {
  BOT_STARTER_CATEGORIES,
  BOT_STARTER_CURATED_ANSWERS,
  BOT_STARTER_QUESTIONS,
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

  it("returns honest unknown answer when zero sources match or topScore is too low", () => {
    const none = buildNoInfoBotAnswer("好きな映画は？");
    expect(none.confidence).toBe("none");
    expect(none.answer).toContain("見当たらない");
    expect(buildRuleBasedBotAnswer("好きな映画は？", []).confidence).toBe(
      "none",
    );
    expect(
      buildRuleBasedBotAnswer(
        "関係ない質問",
        [
          {
            id: "chk-x",
            kind: "knowledge",
            label: "別トピック",
            content: "偶然かすった内容。",
          },
        ],
        { topScore: 1.5 },
      ).confidence,
    ).toBe("none");
  });

  it("serves curated answers for ALL starter category questions even in rule-based mode", () => {
    const allStarterQuestions = [
      ...new Set(BOT_STARTER_CATEGORIES.flatMap((c) => c.questions)),
    ];
    for (const starter of allStarterQuestions) {
      expect(starter in BOT_STARTER_CURATED_ANSWERS).toBe(true);
      const reply = buildRuleBasedBotAnswer(starter, []);
      expect(reply.confidence).toBe("high");
      expect(reply.followUpQuestions.length).toBeGreaterThan(0);
      expect(isBotAnswerPayload(reply)).toBe(true);
      expect(reply.answer).not.toContain("Whyly");
    }
    for (const starter of BOT_STARTER_QUESTIONS) {
      expect(starter in BOT_STARTER_CURATED_ANSWERS).toBe(true);
    }
    const normalized = buildRuleBasedBotAnswer(
      "AIや仕組み化はどんな考え方で使っている",
      [],
    );
    expect(normalized.answer).toContain("余白をつくる道具");
  });

  it("formats structured heading, deduplicates near-identical items, uses honest topScore confidence, and generates dynamic follow-ups", () => {
    const reply = buildRuleBasedBotAnswer(
      "休日の寝不足を戻すときのコツは？",
      [
        {
          id: "chk-lc-034",
          kind: "knowledge",
          label: "休日の寝不足返済でも「睡眠中央時刻」を大きくずらさない",
          content:
            "週末に昼まで寝て体内時計を崩すより、少し早寝・少し遅起きでリズムを保って戻す。",
        },
        {
          id: "chk-lc-dup",
          kind: "knowledge",
          label: "重複候補",
          content:
            "週末に昼まで寝て体内時計を崩すより、少し早寝・少し遅起きでリズムを保って戻す。",
        },
        {
          id: "chk-lc-033",
          kind: "knowledge",
          label: "睡眠は質より量が先",
          content: "まずは必要な睡眠時間を確保する。",
        },
      ],
      { topScore: 5.5 },
    );

    expect(reply.confidence).toBe("medium");
    expect(reply.answer).toContain(
      "■ 休日の寝不足返済でも「睡眠中央時刻」を大きくずらさない",
    );
    expect(reply.answer).toContain("・睡眠は質より量が先：");
    expect(reply.answer).not.toContain("重複候補");
    expect(reply.followUpQuestions[0]).toBe(
      "「睡眠は質より量が先」の具体例やコツも教えて",
    );
    expect(isBotAnswerPayload(reply)).toBe(true);

    expect(buildBotShareUrl("https://tatchan.app/some/path?q=secret")).toBe(
      "https://tatchan.app/",
    );
    expect(buildBotShareText()).toContain("#たっちゃんBot");

    const quoted = buildBotShareText({
      question: "AIをどう使っていますか？",
      answer: "人の余白をつくる道具として\n小さく試して使っています。",
      confidence: "high",
    });
    expect(quoted).toContain("「AIをどう使っていますか？」");
    expect(quoted).toContain(
      "人の余白をつくる道具として 小さく試して使っています。",
    );
    expect(quoted).toContain("#たっちゃんBot");

    const fallbackNoInfo = buildBotShareText({
      question: "好きな映画は？",
      answer: "公開情報には見当たらないです。",
      confidence: "none",
    });
    expect(fallbackNoInfo).not.toContain("好きな映画");
    expect(fallbackNoInfo).toContain("#たっちゃんBot");
  });
});
