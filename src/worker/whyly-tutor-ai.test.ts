import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_WHYLY_TUTOR_REQUEST,
  buildRuleBasedWhylyTutorPlan,
} from "../shared/whyly-tutor.ts";
import { generateWhylyTutorPlanWithGemini } from "./whyly-tutor-ai.ts";

describe("generateWhylyTutorPlanWithGemini", () => {
  it("returns a validated WhylyTutorPlan when Gemini responds with valid fenced JSON", async () => {
    const validPlan = buildRuleBasedWhylyTutorPlan(DEFAULT_WHYLY_TUTOR_REQUEST);
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: `\`\`\`json\n${JSON.stringify(validPlan)}\n\`\`\`` },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const plan = await generateWhylyTutorPlanWithGemini(
      DEFAULT_WHYLY_TUTOR_REQUEST,
      { apiKey: "test-key", fetchImpl: mockFetch },
    );

    expect(plan).toEqual(validPlan);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("returns null on HTTP error or malformed schema", async () => {
    const errorFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("boom", { status: 500 }));
    expect(
      await generateWhylyTutorPlanWithGemini(DEFAULT_WHYLY_TUTOR_REQUEST, {
        apiKey: "test-key",
        fetchImpl: errorFetch,
      }),
    ).toBeNull();

    const badFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: JSON.stringify({ steps: [] }) }] } },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    expect(
      await generateWhylyTutorPlanWithGemini(DEFAULT_WHYLY_TUTOR_REQUEST, {
        apiKey: "test-key",
        fetchImpl: badFetch,
      }),
    ).toBeNull();
  });
});
