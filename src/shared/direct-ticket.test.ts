import { describe, expect, it } from "vitest";
import {
  DIRECT_TICKET_PRICE_JPY,
  MAX_TICKET_QUESTION_LENGTH,
  MAX_TICKET_REPLY_LENGTH,
  generateTicketCode,
  isDirectChatFlagEnabled,
  normalizeTicketCode,
  validateDirectTicketDraft,
  validateDirectTicketReply,
} from "./direct-ticket.ts";

describe("direct-ticket shared domain", () => {
  it("uses fixed 100 JPY price and strict feature flag check", () => {
    expect(DIRECT_TICKET_PRICE_JPY).toBe(100);
    expect(isDirectChatFlagEnabled("true")).toBe(true);
    expect(isDirectChatFlagEnabled(" true ")).toBe(true);
    expect(isDirectChatFlagEnabled("false")).toBe(false);
    expect(isDirectChatFlagEnabled("1")).toBe(false);
    expect(isDirectChatFlagEnabled(undefined)).toBe(false);
  });

  it("generates unambiguous DT-XXXX-XXXX codes and normalizes input", () => {
    const code = generateTicketCode();
    expect(code).toMatch(
      /^DT-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/,
    );
    expect(normalizeTicketCode(code)).toBe(code);
    expect(normalizeTicketCode(code.toLowerCase().replaceAll("-", ""))).toBe(
      code,
    );
    expect(normalizeTicketCode(`  ${code.replaceAll("-", " ")}  `)).toBe(code);
    expect(normalizeTicketCode("DT-0000-1111")).toBeNull();
    expect(normalizeTicketCode("INVALID")).toBeNull();
  });

  it("validates direct ticket draft boundaries and defaults", () => {
    const ok = validateDirectTicketDraft({
      questionText: "  10km 34分切りに向けた\u0007練習配分を教えてください  ",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.topic).toBe("other");
      expect(ok.data.replyStyle).toBe("quick_conclusion");
      expect(ok.data.questionText).toBe(
        "10km 34分切りに向けた練習配分を教えてください",
      );
    }

    expect(validateDirectTicketDraft({ questionText: "短い" }).ok).toBe(false);
    expect(
      validateDirectTicketDraft({
        questionText: "あ".repeat(MAX_TICKET_QUESTION_LENGTH + 1),
      }).ok,
    ).toBe(false);
    expect(
      validateDirectTicketDraft({
        questionText: "あ".repeat(MAX_TICKET_QUESTION_LENGTH),
        replyStyle: "step_by_step",
        topic: "running",
      }).ok,
    ).toBe(true);
    expect(
      validateDirectTicketDraft({
        questionText: "有効な質問文です",
        replyStyle: "invalid",
      }).ok,
    ).toBe(false);
    expect(validateDirectTicketDraft(null).ok).toBe(false);
  });

  it("validates admin reply text boundaries", () => {
    expect(validateDirectTicketReply({ replyText: "   " }).ok).toBe(false);
    expect(
      validateDirectTicketReply({
        replyText: "あ".repeat(MAX_TICKET_REPLY_LENGTH + 1),
      }).ok,
    ).toBe(false);
    const ok = validateDirectTicketReply({
      replyText: "  まずは週1回の1000m×5から始めてみてください。\u0000  ",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.replyText).toBe("まずは週1回の1000m×5から始めてみてください。");
    }
  });
});
