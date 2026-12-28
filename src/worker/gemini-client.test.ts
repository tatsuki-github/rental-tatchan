import { afterEach, describe, expect, it, vi } from "vitest";
import { callGeminiJson } from "./gemini-client.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

const isSimplePayload = (value: unknown): value is { readonly ok: true } =>
  typeof value === "object" &&
  value !== null &&
  (value as { ok?: unknown }).ok === true;

describe("callGeminiJson", () => {
  it("sends API key in x-goog-api-key header, encodes model name, and parses valid JSON", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: JSON.stringify({ ok: true }) }] } },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await callGeminiJson("prompt", isSimplePayload, {
      apiKey: "secret-key",
      model: "gemini/custom",
      fetchImpl: mockFetch,
    });

    expect(result).toEqual({ ok: true });
    const [url, init] = mockFetch.mock.calls[0] ?? [];
    expect(String(url)).toContain("models/gemini%2Fcustom:generateContent");
    expect(String(url)).not.toContain("secret-key");
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "secret-key",
    );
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
      fetchImpl: mockFetch,
    });

    expect(result).toBeNull();
    expect(cancel).toHaveBeenCalledTimes(1);
    const logged = String(warnSpy.mock.calls[0]?.[0]);
    expect(logged).toContain("http_error");
    expect(logged).toContain('"roleId":"whyly-tutor"');
    expect(logged).not.toContain("super-secret-key");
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
