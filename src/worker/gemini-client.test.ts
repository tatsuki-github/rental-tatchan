import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_GEMINI_RESPONSE_BYTES, callGeminiJson } from "./gemini-client.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

const isSimplePayload = (value: unknown): value is { readonly ok: true } =>
  typeof value === "object" &&
  value !== null &&
  (value as { ok?: unknown }).ok === true;

describe("callGeminiJson", () => {
  it("sends API key in x-goog-api-key header, encodes model name, parses valid JSON, and logs token usage", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: "STOP",
              content: { parts: [{ text: JSON.stringify({ ok: true }) }] },
            },
          ],
          usageMetadata: {
            promptTokenCount: 120,
            candidatesTokenCount: 45,
            totalTokenCount: 165,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await callGeminiJson("secret-prompt-text", isSimplePayload, {
      apiKey: "secret-key",
      model: "gemini/custom",
      roleId: "running-coach",
      fetchImpl: mockFetch,
    });

    expect(result).toEqual({ ok: true });
    const [url, init] = mockFetch.mock.calls[0] ?? [];
    expect(String(url)).toContain("models/gemini%2Fcustom:generateContent");
    expect(String(url)).not.toContain("secret-key");
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "secret-key",
    );

    const logged = JSON.parse(String(infoSpy.mock.calls[0]?.[0])) as Record<
      string,
      unknown
    >;
    expect(logged).toMatchObject({
      event: "gemini_call_completed",
      roleId: "running-coach",
      attempts: 1,
      promptTokens: 120,
      outputTokens: 45,
      totalTokens: 165,
      finishReason: "STOP",
    });
    expect(JSON.stringify(logged)).not.toContain("secret-key");
    expect(JSON.stringify(logged)).not.toContain("secret-prompt-text");
  });

  it("cancels non-OK response body and logs structured warning without leaking apiKey", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const cancel = vi.fn().mockResolvedValue(undefined);
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue({
      ok: false,
      status: 503,
      body: { cancel },
    } as unknown as Response);

    const result = await callGeminiJson("prompt", isSimplePayload, {
      apiKey: "super-secret-key",
      roleId: "whyly-tutor",
      maxRetries: 0,
      fetchImpl: mockFetch,
    });

    expect(result).toBeNull();
    expect(cancel).toHaveBeenCalledTimes(1);
    const logged = String(warnSpy.mock.calls[0]?.[0]);
    expect(logged).toContain("http_error");
    expect(logged).toContain('"roleId":"whyly-tutor"');
    expect(logged).not.toContain("super-secret-key");
  });

  it("retries once on transient 429/503 and does not retry on 400", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    const transientFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("busy", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              { content: { parts: [{ text: JSON.stringify({ ok: true }) }] } },
            ],
          }),
          { status: 200 },
        ),
      );

    expect(
      await callGeminiJson("prompt", isSimplePayload, {
        apiKey: "k",
        retryDelayMs: 0,
        fetchImpl: transientFetch,
      }),
    ).toEqual({ ok: true });
    expect(transientFetch).toHaveBeenCalledTimes(2);
    expect(infoSpy.mock.calls[0]?.[0]).toContain('"attempts":2');

    const badRequestFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("bad request", { status: 400 }));
    expect(
      await callGeminiJson("prompt", isSimplePayload, {
        apiKey: "k",
        retryDelayMs: 0,
        fetchImpl: badRequestFetch,
      }),
    ).toBeNull();
    expect(badRequestFetch).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain('"attempts":1');
  });

  it("rejects oversized Gemini responses before parsing JSON", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const hugeBody = "x".repeat(MAX_GEMINI_RESPONSE_BYTES + 128);
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(hugeBody, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await callGeminiJson("prompt", isSimplePayload, {
      apiKey: "k",
      fetchImpl: mockFetch,
    });

    expect(result).toBeNull();
    expect(warnSpy.mock.calls[0]?.[0]).toContain("response_too_large");
  });

  it("returns null on timeout abort, empty candidates, or malformed JSON text", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const timeoutFetch = vi.fn<typeof fetch>().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          });
        }),
    );
    expect(
      await callGeminiJson("prompt", isSimplePayload, {
        apiKey: "k",
        timeoutMs: 10,
        fetchImpl: timeoutFetch,
      }),
    ).toBeNull();

    const emptyFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify({ candidates: [] }), { status: 200 }),
      );
    expect(
      await callGeminiJson("prompt", isSimplePayload, {
        apiKey: "k",
        fetchImpl: emptyFetch,
      }),
    ).toBeNull();

    const malformedFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "{bad json" }] } }],
        }),
        { status: 200 },
      ),
    );
    expect(
      await callGeminiJson("prompt", isSimplePayload, {
        apiKey: "k",
        fetchImpl: malformedFetch,
      }),
    ).toBeNull();

    expect(warnSpy).toHaveBeenCalledTimes(3);
  });
});
