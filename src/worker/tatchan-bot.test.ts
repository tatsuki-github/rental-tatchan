import { beforeEach, describe, expect, it, vi } from "vitest";
import app, { resetRateLimitStore } from "./index.ts";
import { retrieveTatchanBotContext } from "./tatchan-bot-retrieval.ts";

describe("tatchan-bot Worker & retrieval", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("retrieves public owner memories across topics and returns empty for unrelated questions", async () => {
    const aiResult = await retrieveTatchanBotContext({
      question: "AIや仕組み化はどんな考え方で使っている？",
    });
    expect(aiResult.sources.length).toBeGreaterThan(0);
    expect(aiResult.contextBundle.ownerMemories.length).toBeGreaterThan(0);

    const runResult = await retrieveTatchanBotContext({
      question: "ランニングの練習で大事にしていることは？",
    });
    expect(runResult.sources.length).toBeGreaterThan(0);

    const overviewResult = await retrieveTatchanBotContext({
      question: "たっちゃんってどんな人で、何を大事にしている？",
    });
    expect(overviewResult.sources.length).toBeGreaterThan(0);

    const unrelated = await retrieveTatchanBotContext({
      question: "今日の火星の気温は？",
    });
    expect(unrelated.sources).toHaveLength(0);
  });

  it("POST /api/chat returns honest unknown response when zero sources match", async () => {
    const res = await app.request("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost",
      },
      body: JSON.stringify({ question: "今日の火星の気温は？", history: [] }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      confidence: string;
      mode: string;
      sources: unknown[];
    };
    expect(body.confidence).toBe("none");
    expect(body.mode).toBe("rule_based");
    expect(body.sources).toHaveLength(0);
  });

  it("POST /api/chat falls back to grounded rule-based answer without Gemini key", async () => {
    const res = await app.request("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost",
      },
      body: JSON.stringify({
        question: "AIや仕組み化で大事にしている考え方は？",
        history: [],
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      answer: string;
      mode: string;
      sources: { id: string; content: string }[];
    };
    expect(body.mode).toBe("rule_based");
    expect(body.sources.length).toBeGreaterThan(0);
    expect(body.answer.length).toBeGreaterThan(0);
  });

  it("redirects legacy rental.tatchan.app requests to https://tatchan.app with 301", async () => {
    const res = await app.request(
      "https://rental.tatchan.app/pricing?from=old",
      { method: "GET" },
    );
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe(
      "https://tatchan.app/pricing?from=old",
    );

    // Keep Stripe webhook reachable during cutover.
    const webhookRes = await app.request(
      "https://rental.tatchan.app/api/stripe/webhook",
      { method: "POST", body: "{}" },
    );
    expect(webhookRes.status).not.toBe(301);
  });

  it("attaches server-verified sources when Gemini responds", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      answer:
                        "正直なところ、AIは人が本来のことに集中するための余白をつくる道具かなと思ってます。",
                      confidence: "high",
                      followUpQuestions: ["小さく始めるコツは？"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await app.request(
      "/api/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost",
        },
        body: JSON.stringify({
          question: "AIや仕組み化はどんな考え方で使っている？",
          history: [],
        }),
      },
      { GEMINI_API_KEY: "test-key" },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      mode: string;
      sources: { id: string }[];
      answer: string;
    };
    expect(body.mode).toBe("ai");
    expect(body.sources.length).toBeGreaterThan(0);
    expect(body.answer).toContain("余白をつくる道具");
    fetchSpy.mockRestore();
  });
});
