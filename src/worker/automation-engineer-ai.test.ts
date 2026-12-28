import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
  buildRuleBasedAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import { generateAutomationBlueprintWithGemini } from "./automation-engineer-ai.ts";

describe("generateAutomationBlueprintWithGemini", () => {
  it("returns a validated AutomationBlueprint when Gemini returns valid JSON", async () => {
    const valid = buildRuleBasedAutomationBlueprint(
      DEFAULT_AUTOMATION_ENGINEER_REQUEST,
    );
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: JSON.stringify(valid) }] } },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await generateAutomationBlueprintWithGemini(
      DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      { apiKey: "test-key", fetchImpl: mockFetch },
    );

    expect(result).toEqual(valid);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("returns null on non-200 status or invalid schema", async () => {
    const errorFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("err", { status: 503 }));
    expect(
      await generateAutomationBlueprintWithGemini(
        DEFAULT_AUTOMATION_ENGINEER_REQUEST,
        { apiKey: "test-key", fetchImpl: errorFetch },
      ),
    ).toBeNull();

    const badFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ headline: "missing rest" }) }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    expect(
      await generateAutomationBlueprintWithGemini(
        DEFAULT_AUTOMATION_ENGINEER_REQUEST,
        { apiKey: "test-key", fetchImpl: badFetch },
      ),
    ).toBeNull();
  });
});
