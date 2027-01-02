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

    const oshieteUnrelated = await retrieveTatchanBotContext({
      question: "今日の火星の気温と好きな映画を教えて",
    });
    expect(oshieteUnrelated.sources).toHaveLength(0);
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

  it("reranks D1 FTS5 chunks by phrase/label match ahead of generic terms and owner memories", async () => {
    const db = {
      prepare(sql: string) {
        const stmt = {
          bind() {
            return stmt;
          },
          async first() {
            return null;
          },
          async run() {
            return { meta: { changes: 0 } };
          },
          async all<T>() {
            if (sql.includes("knowledge_chunks_fts")) {
              return {
                results: [
                  {
                    id: "chk-wt-004",
                    role_scopes: "whyly-tutor",
                    source_label: "間違いの受け止め方",
                    content: "間違いをそのままにせず、原因を意識して振り返る。",
                    updated_at: "2026-12-29",
                  },
                  {
                    id: "chk-lc-034",
                    role_scopes: "life-counselor",
                    source_label:
                      "休日の寝不足返済でも「睡眠中央時刻」を大きくずらさない",
                    content:
                      "週末に昼まで寝て体内時計を崩すより、少し早寝・少し遅起きでリズムを保って戻す。",
                    updated_at: "2027-01-02",
                  },
                ] as unknown as readonly T[],
              };
            }
            return { results: [] as readonly T[] };
          },
        };
        return stmt;
      },
    };

    const result = await retrieveTatchanBotContext({
      question: "睡眠中央時刻はどう意識する？",
      db,
    });
    expect(result.sources[0]?.id).toBe("chk-lc-034");
    expect(result.topScore).toBeGreaterThanOrEqual(8);

    // Explicit follow-up pulls context from previous user turn and ignores generic "具体".
    const followUp = await retrieveTatchanBotContext({
      question: "もう少し具体的に教えて",
      history: [{ role: "user", text: "睡眠中央時刻" }],
      db,
    });
    expect(followUp.sources[0]?.id).toBe("chk-lc-034");

    // Unrelated short question does NOT bleed previous topic context.
    const unrelatedAfterRunning = await retrieveTatchanBotContext({
      question: "今日の火星の気温は？",
      history: [
        { role: "user", text: "ランニングの練習で大事にしていることは？" },
      ],
      db,
    });
    expect(unrelatedAfterRunning.sources).toHaveLength(0);
  });

  it("joins FTS5 by chunk id (not rowid) and prefers running-coach over automation-engineer on running questions", async () => {
    let capturedSql = "";
    const db = {
      prepare(sql: string) {
        capturedSql = sql;
        const stmt = {
          bind() {
            return stmt;
          },
          async first() {
            return null;
          },
          async run() {
            return { meta: { changes: 0 } };
          },
          async all<T>() {
            if (sql.includes("knowledge_chunks_fts")) {
              return {
                results: [
                  {
                    id: "chk-ae-002",
                    role_scopes: "automation-engineer",
                    source_label: "最小構成・低固定費",
                    content:
                      "固定費ゼロ〜最小と、現場の人が引き継げるシンプルさを優先する。",
                    updated_at: "2026-12-29",
                  },
                  {
                    id: "chk-rc-039",
                    role_scopes: "running-coach",
                    source_label:
                      "多忙期は「45/15＋ゆるジョグ」の超シンプル構成で回す",
                    content:
                      "時間がない時期でも、45秒疾走/15秒休息とゆるジョグの2軸に絞れば走力は十分保てる。",
                    updated_at: "2027-01-02",
                  },
                ] as unknown as readonly T[],
              };
            }
            return { results: [] as readonly T[] };
          },
        };
        return stmt;
      },
    };

    const result = await retrieveTatchanBotContext({
      question: "多忙な時期のシンプルな練習構成は？",
      db,
    });
    expect(capturedSql).toContain("c.id = f.id");
    expect(capturedSql).not.toContain("c.rowid = f.rowid");
    expect(result.sources[0]?.id).toBe("chk-rc-039");
    expect(result.sources.some((s) => s.id === "chk-ae-002")).toBe(false);
    expect(result.sources.some((s) => s.id === "mem-ae-003")).toBe(false);
  });
});
