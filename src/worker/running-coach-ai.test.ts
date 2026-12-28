import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  buildRuleBasedRunningPlan,
} from "../shared/running-coach.ts";
import { generateRunningPlanWithGemini } from "./running-coach-ai.ts";

describe("generateRunningPlanWithGemini", () => {
  it("returns a validated RunningCoachPlan when Gemini returns valid JSON", async () => {
    const validPlan = buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST);
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(validPlan) }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const plan = await generateRunningPlanWithGemini(
      DEFAULT_RUNNING_COACH_REQUEST,
      {
        apiKey: "test-key",
        fetchImpl: mockFetch,
      },
    );

    expect(plan).toEqual(validPlan);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("returns null when Gemini responds with non-200 status", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("upstream error", { status: 503 }));

    const plan = await generateRunningPlanWithGemini(
      DEFAULT_RUNNING_COACH_REQUEST,
      {
        apiKey: "test-key",
        fetchImpl: mockFetch,
      },
    );

    expect(plan).toBeNull();
  });

  it("returns null when Gemini returns malformed schema", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: JSON.stringify({ weeklyTheme: "incomplete" }) },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const plan = await generateRunningPlanWithGemini(
      DEFAULT_RUNNING_COACH_REQUEST,
      {
        apiKey: "test-key",
        fetchImpl: mockFetch,
      },
    );

    expect(plan).toBeNull();
  });
});
