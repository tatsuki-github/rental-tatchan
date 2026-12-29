import { describe, expect, it, vi } from "vitest";
import {
  buildDirectRequestEmailContent,
  createCloudflareContactMailer,
  escapeHtml,
} from "./contact-mailer.ts";

describe("contact-mailer", () => {
  it("escapes HTML/XSS payloads and tags high distress subjects", () => {
    const content = buildDirectRequestEmailContent({
      input: {
        name: '<script>alert("x")</script>',
        replyEmail: "user@example.com",
        roleId: "life-counselor",
        kind: "life_talk",
        preferredFormat: "email_async",
        summary: "<b>summary</b>\nline2",
        message: "もう消えたい気持ちが続いています<img src=x onerror=alert(1)>",
        idempotencyKey: "123e4567-e89b-42d3-a456-426614174000",
        website: "",
      },
      referenceId: "REQ-ABCD1234",
      highDistress: true,
      receivedAtIso: "2026-12-29T00:00:00.000Z",
    });

    expect(content.subject).toContain("[要配慮]");
    expect(content.subject).toContain("REQ-ABCD1234");
    expect(content.html).not.toContain("<script>");
    expect(content.html).not.toContain("<img");
    expect(content.html).toContain("&lt;script&gt;");
    expect(content.html).toContain("要配慮フラグ");
    expect(content.replyTo).toBe("user@example.com");
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });

  it("calls send_email binding with locked recipient and enforces timeout", async () => {
    const send = vi.fn().mockResolvedValue({ messageId: "msg-1" });
    const mailer = createCloudflareContactMailer({
      binding: { send },
      fromAddress: "noreply@tatchan.app",
      toAddress: "contact@tatchan.app",
      timeoutMs: 100,
    });

    const result = await mailer.send({
      input: {
        name: "たなか",
        replyEmail: "user@example.com",
        roleId: "automation-engineer",
        kind: "automation",
        preferredFormat: "quote",
        summary: "",
        message: "名簿自動化についてスポットで依頼したいです。",
        idempotencyKey: "123e4567-e89b-42d3-a456-426614174000",
        website: "",
      },
      referenceId: "REQ-00001111",
      highDistress: false,
    });

    expect(result.messageId).toBe("msg-1");
    expect(send).toHaveBeenCalledTimes(1);
    const call = send.mock.calls[0]?.[0];
    expect(call.from).toBe("noreply@tatchan.app");
    expect(call.to).toBe("contact@tatchan.app");
    expect(call.replyTo).toBe("user@example.com");

    const hungMailer = createCloudflareContactMailer({
      binding: {
        send: () => new Promise(() => undefined),
      },
      fromAddress: "noreply@tatchan.app",
      toAddress: "contact@tatchan.app",
      timeoutMs: 15,
    });
    await expect(
      hungMailer.send({
        input: {
          name: "たなか",
          replyEmail: "user@example.com",
          roleId: null,
          kind: "general",
          preferredFormat: "email_async",
          summary: "",
          message: "タイムアウトのテスト本文です。",
          idempotencyKey: "123e4567-e89b-42d3-a456-426614174000",
          website: "",
        },
        referenceId: "REQ-TIMEOUT",
        highDistress: false,
      }),
    ).rejects.toThrow("MAILER_TIMEOUT");
  });
});
