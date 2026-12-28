import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LIFE_COUNSELOR_REQUEST,
  buildRuleBasedLifeCounselorNote,
} from "../shared/life-counselor.ts";
import { generateLifeCounselorNoteWithGemini } from "./life-counselor-ai.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("generateLifeCounselorNoteWithGemini", () => {
  it("always enforces deterministic high-distress hotline notice and overrides push tone in prompt", async () => {
    const rawAiNote = {
      ...buildRuleBasedLifeCounselorNote(DEFAULT_LIFE_COUNSELOR_REQUEST),
      safetyNotice: "omit hotlines",
    };
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: JSON.stringify(rawAiNote) }] } },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await generateLifeCounselorNoteWithGemini(
      {
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        emotionalLoad: "exhausted",
        tone: "encouraging_push",
      },
      { apiKey: "test-key", fetchImpl: mockFetch },
    );

    expect(result).not.toBeNull();
    expect(result?.safetyNotice).toContain("0120-279-338");
    expect(result?.safetyNotice).toContain("0570-064-556");

    const requestBody = JSON.parse(
      String(mockFetch.mock.calls[0]?.[1]?.body),
    ) as {
      system_instruction?: { parts: Array<{ text: string }> };
      contents: Array<{ parts: Array<{ text: string }> }>;
    };
    const promptText = requestBody.contents[0]?.parts[0]?.text ?? "";
    expect(promptText).not.toContain("少し背中を押してほしい");
    expect(promptText).toContain("<user_input>");
    expect(requestBody.system_instruction?.parts[0]?.text).toContain("ルール:");
    expect(requestBody.system_instruction?.parts[0]?.text).toContain(
      "<owner_memory>",
    );
  });

  it("returns null on HTTP error or invalid schema", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const errFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("err", { status: 500 }));
    expect(
      await generateLifeCounselorNoteWithGemini(
        DEFAULT_LIFE_COUNSELOR_REQUEST,
        { apiKey: "k", fetchImpl: errFetch },
      ),
    ).toBeNull();

    const badFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: JSON.stringify({ options: [] }) }] } },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    expect(
      await generateLifeCounselorNoteWithGemini(
        DEFAULT_LIFE_COUNSELOR_REQUEST,
        { apiKey: "k", fetchImpl: badFetch },
      ),
    ).toBeNull();
  });
});
