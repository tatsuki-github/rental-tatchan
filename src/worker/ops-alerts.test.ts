import { describe, expect, it, vi } from "vitest";
import {
  buildOpsAlertEmailContent,
  createOpsAlertSender,
} from "./ops-alerts.ts";

describe("ops-alerts", () => {
  it("builds zero-PII email content, coerces unsafe status to unknown/none, and handles invalid kind safely", () => {
    const content = buildOpsAlertEmailContent({
      kind: "stripe_invoice_payment_failed",
      status: "past_due\r\nBcc: evil@example.com<script>" as never,
      occurredAtIso: "2026-12-29T05:00:00.000Z",
    });

    expect(content.subject).not.toContain("\r");
    expect(content.subject).not.toContain("\n");
    expect(content.subject).toContain("支払い失敗（要確認）");
    expect(content.html).not.toContain("<script>");
    expect(content.text).toContain("IDは含まれていません");
  });

  it("never throws when send_email binding rejects or alert kind is invalid", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const send = createOpsAlertSender({
      binding: {
        send: vi.fn().mockRejectedValueOnce(new Error("MAIL_DOWN")),
      },
      fromAddress: "noreply@tatchan.app",
      toAddress: "owner@example.com",
    });

    await expect(
      send({ kind: "stripe_checkout_synced", status: "active" }),
    ).resolves.toBeUndefined();
    await expect(
      send({ kind: "invalid_kind" as never, status: "active" }),
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledTimes(2);
    warnSpy.mockRestore();
  });

  it("formats zero-PII tip alerts safely with amount and cheerTag", () => {
    const content = buildOpsAlertEmailContent({
      kind: "stripe_tip_completed",
      status: "active",
      amountJpy: 1000,
      cheerTag: "helpful_menu",
      occurredAtIso: "2026-12-31T12:00:00.000Z",
    });

    expect(content.subject).toContain("応援チップ（投げ銭）受信");
    expect(content.subject).toContain("¥1,000");
    expect(content.text).toContain("helpful_menu");
    expect(content.text).toContain("IDは含まれていません");

    const unsafe = buildOpsAlertEmailContent({
      kind: "stripe_tip_completed",
      status: "active",
      amountJpy: -100,
      cheerTag: "<script>bad</script>",
    });
    expect(unsafe.html).not.toContain("<script>");
    expect(unsafe.text).not.toContain("¥-100");
  });
});
