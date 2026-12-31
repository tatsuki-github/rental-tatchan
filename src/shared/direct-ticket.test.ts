import { describe, expect, it } from "vitest";
import {
  DIRECT_TICKET_PRICE_JPY,
  MAX_TICKET_QUESTION_LENGTH,
  MAX_TICKET_REPLY_LENGTH,
  buildCombinedQuestionText,
  generateTicketCode,
  isDirectChatFlagEnabled,
  normalizeTicketCode,
  roleIdToTicketTopic,
  validateDirectTicketDraft,
  validateDirectTicketReply,
} from "./direct-ticket.ts";

describe("direct-ticket shared domain", () => {
  it("uses ¥100 one-time price and strict feature flag", () => {
    expect(DIRECT_TICKET_PRICE_JPY).toBe(100);
    expect(isDirectChatFlagEnabled("true")).toBe(true);
    expect(isDirectChatFlagEnabled(" true ")).toBe(true);
    expect(isDirectChatFlagEnabled("false")).toBe(false);
    expect(isDirectChatFlagEnabled(undefined)).toBe(false);
  });

  it("generates and normalizes unambiguous DT-XXXX-XXXX codes", () => {
    const code = generateTicketCode();
    expect(code).toMatch(
      /^DT-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/,
    );
    expect(
      normalizeTicketCode(` ${code.toLowerCase().replaceAll("-", " ")} `),
    ).toBe(code);
    expect(normalizeTicketCode("DT-0O1I-ABCD")).toBeNull();
    expect(normalizeTicketCode("RTCH-ABCD-2345-EFGH-6789")).toBeNull();
  });

  it("validates draft inputs and rejects bad enums and lengths", () => {
    const ok = validateDirectTicketDraft({
      topic: "running",
      replyStyle: "quick_conclusion",
      questionText: "今週の1000mは何本が良さそうですか？",
      contextSummary: "10kmレース2週間前",
      roleId: "running-coach",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(buildCombinedQuestionText(ok.data)).toContain("【参考メモ】");
    }

    const tooShort = validateDirectTicketDraft({
      topic: "running",
      replyStyle: "quick_conclusion",
      questionText: "短い",
    });
    expect(tooShort.ok).toBe(false);

    const tooLong = validateDirectTicketDraft({
      topic: "study",
      replyStyle: "step_by_step",
      questionText: "あ".repeat(MAX_TICKET_QUESTION_LENGTH + 1),
    });
    expect(tooLong.ok).toBe(false);

    const badEnum = validateDirectTicketDraft({
      topic: "invalid",
      replyStyle: "unknown",
      questionText: "有効な長さの質問です",
    });
    expect(badEnum.ok).toBe(false);
  });

  it("validates reply text boundaries and maps shift roles", () => {
    expect(
      validateDirectTicketReply({ replyText: "結論：4本で十分です。" }).ok,
    ).toBe(true);
    expect(validateDirectTicketReply({ replyText: "   " }).ok).toBe(false);
    expect(
      validateDirectTicketReply({
        replyText: "い".repeat(MAX_TICKET_REPLY_LENGTH + 1),
      }).ok,
    ).toBe(false);

    expect(roleIdToTicketTopic("running-coach")).toBe("running");
    expect(roleIdToTicketTopic("whyly-tutor")).toBe("study");
    expect(roleIdToTicketTopic("automation-engineer")).toBe("automation");
    expect(roleIdToTicketTopic("life-counselor")).toBe("other");
    expect(roleIdToTicketTopic(null)).toBe("other");
  });
});
