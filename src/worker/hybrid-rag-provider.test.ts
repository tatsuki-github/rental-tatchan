import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  KNOWLEDGE_CORPUS_SEED,
  buildKnowledgeIndexTokens,
  buildSafeFtsMatchQuery,
  tokenizeForJapaneseSearch,
} from "../shared/knowledge-corpus.ts";
import type { D1DatabaseLike } from "./billing-repository.ts";
import {
  createHybridRagKnowledgeProvider,
  mergeWithRrf,
} from "./hybrid-rag-provider.ts";

describe("knowledge corpus tokenization & Hybrid RAG provider", () => {
  it("tokenizes Japanese bigrams and ASCII terms safely without FTS operators", () => {
    const tokens = tokenizeForJapaneseSearch('膝の痛み AND "Garmin" 45/15');
    expect(tokens).toContain("garmin");
    expect(tokens).toContain("膝の");
    expect(tokens).toContain("痛み");
    expect(tokens).not.toContain("and");

    const ftsQuery = buildSafeFtsMatchQuery('膝の痛み "OR" *');
    expect(ftsQuery).toBeTruthy();
    expect(ftsQuery).toContain('"痛み"');
    expect(buildSafeFtsMatchQuery("")).toBeNull();
  });

  it("fuses lexical and vector rankings deterministically via RRF without duplicate inflation", () => {
    const merged = mergeWithRrf({
      lexicalRankedIds: ["chk-a", "chk-a", "chk-b"],
      vectorHits: [
        { id: "chk-b", score: 0.92 },
        { id: "chk-b", score: 0.91 },
        { id: "chk-c", score: 0.8 },
      ],
    });
    expect(merged[0]?.id).toBe("chk-b");
    expect(merged).toHaveLength(3);
    const scoreA = merged.find((m) => m.id === "chk-a")?.score ?? 0;
    expect(scoreA).toBeCloseTo(1 / 61, 8);
  });

  it("keeps 0002-0019 FTS5 migrations synced with KNOWLEDGE_CORPUS_SEED and indexes every key Japanese term", () => {
    const migrationSql = [
      readFileSync("migrations/0002_knowledge_chunks_fts.sql", "utf8"),
      readFileSync("migrations/0003_knowledge_chunks_v2.sql", "utf8"),
      readFileSync("migrations/0004_knowledge_chunks_v3.sql", "utf8"),
      readFileSync("migrations/0005_knowledge_chunks_v4.sql", "utf8"),
      readFileSync("migrations/0006_knowledge_chunks_v5.sql", "utf8"),
      readFileSync("migrations/0007_knowledge_chunks_v6.sql", "utf8"),
      readFileSync("migrations/0008_knowledge_chunks_v7.sql", "utf8"),
      readFileSync("migrations/0009_knowledge_chunks_v8.sql", "utf8"),
      readFileSync("migrations/0010_knowledge_chunks_v9.sql", "utf8"),
      readFileSync("migrations/0011_knowledge_chunks_v10.sql", "utf8"),
      readFileSync("migrations/0012_remove_whyly_label.sql", "utf8"),
      readFileSync("migrations/0016_knowledge_chunks_v11.sql", "utf8"),
      readFileSync("migrations/0017_knowledge_chunks_v12_episodes.sql", "utf8"),
      readFileSync("migrations/0018_knowledge_chunks_v13_episodes.sql", "utf8"),
      readFileSync("migrations/0019_knowledge_chunks_v14_episodes.sql", "utf8"),
    ].join("\n");
    expect(migrationSql).toContain("idx_stripe_webhook_events_processed");
    for (const entry of KNOWLEDGE_CORPUS_SEED) {
      const tokens = buildKnowledgeIndexTokens(entry);
      expect(migrationSql).toContain(`'${entry.id}'`);
      expect(migrationSql).toContain(tokens);
    }
    const coreQueries = [
      { roleId: "running-coach", term: "痛み" },
      { roleId: "running-coach", term: "仕事" },
      { roleId: "running-coach", term: "スランプ" },
      { roleId: "running-coach", term: "テーパリング" },
      { roleId: "running-coach", term: "心拍" },
      { roleId: "whyly-tutor", term: "基礎" },
      { roleId: "whyly-tutor", term: "テスト" },
      { roleId: "whyly-tutor", term: "暗記" },
      { roleId: "whyly-tutor", term: "間違い" },
      { roleId: "whyly-tutor", term: "ケアレスミス" },
      { roleId: "automation-engineer", term: "自動化" },
      { roleId: "automation-engineer", term: "単純" },
      { roleId: "automation-engineer", term: "プロンプト" },
      { roleId: "automation-engineer", term: "試作品" },
      { roleId: "life-counselor", term: "転職" },
      { roleId: "life-counselor", term: "上司" },
      { roleId: "life-counselor", term: "翌朝" },
      { roleId: "life-counselor", term: "後悔" },
      { roleId: "life-counselor", term: "食欲" },
      { roleId: "running-coach", term: "34分" },
      { roleId: "whyly-tutor", term: "自分の言葉" },
      { roleId: "automation-engineer", term: "ヒアリング" },
      { roleId: "life-counselor", term: "堂々巡り" },
      { roleId: "running-coach", term: "壁打ち" },
      { roleId: "running-coach", term: "ルーティン" },
      { roleId: "whyly-tutor", term: "現在地" },
      { roleId: "automation-engineer", term: "ブラックボックス" },
      { roleId: "life-counselor", term: "散歩" },
      { roleId: "running-coach", term: "ケガ" },
      { roleId: "running-coach", term: "罪悪感" },
      { roleId: "whyly-tutor", term: "ズレた" },
      { roleId: "life-counselor", term: "腹落ち" },
      { roleId: "automation-engineer", term: "息抜き" },
      { roleId: "running-coach", term: "暑さ" },
      { roleId: "whyly-tutor", term: "配点" },
      { roleId: "automation-engineer", term: "出典" },
      { roleId: "life-counselor", term: "SNS" },
      { roleId: "running-coach", term: "ズレたら" },
      { roleId: "running-coach", term: "繁忙期" },
      { roleId: "whyly-tutor", term: "連立方程式" },
      { roleId: "automation-engineer", term: "アプリ化" },
      { roleId: "life-counselor", term: "中途半端" },
      { roleId: "running-coach", term: "突っ込む" },
      { roleId: "whyly-tutor", term: "長文" },
      { roleId: "automation-engineer", term: "成功例" },
      { roleId: "life-counselor", term: "同じ毎日" },
      { roleId: "running-coach", term: "第3の案" },
      { roleId: "automation-engineer", term: "冪等性" },
      { roleId: "running-coach", term: "中強度走" },
      { roleId: "whyly-tutor", term: "セルフトーク" },
      { roleId: "life-counselor", term: "睡眠中央時刻" },
      { roleId: "running-coach", term: "時計を外す" },
      { roleId: "automation-engineer", term: "ヒヤリハット" },
      { roleId: "life-counselor", term: "考えすぎ" },
      { roleId: "running-coach", term: "猛暑" },
      { roleId: "automation-engineer", term: "目視" },
      { roleId: "running-coach", term: "安請け合い" },
      { roleId: "running-coach", term: "新シューズ" },
      { roleId: "automation-engineer", term: "止血" },
    ];
    for (const q of coreQueries) {
      const queryTokens = tokenizeForJapaneseSearch(q.term);
      const matched = KNOWLEDGE_CORPUS_SEED.some((entry) => {
        if (!entry.roleScopes.includes(q.roleId as never)) {
          return false;
        }
        const indexSet = new Set(buildKnowledgeIndexTokens(entry).split(" "));
        return (
          queryTokens.length > 0 &&
          queryTokens.every((token) => indexSet.has(token))
        );
      });
      expect(matched, `Missing FTS tokens for "${q.term}" (${q.roleId})`).toBe(
        true,
      );
    }
  });

  it("filters wrong-scope and PII-bearing chunks, hydrates vector-only hits, and fails open on DB error", async () => {
    const db: D1DatabaseLike = {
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
                    id: "chk-rc-001",
                    role_scopes: "running-coach",
                    source_label: "疲労管理",
                    content: "張りが出たら悪化させず明日も走れるかで止める。",
                    updated_at: "2026-12-29",
                  },
                  {
                    id: "chk-wrong",
                    role_scopes: "whyly-tutor",
                    source_label: "別シフト",
                    content: "ここは混ざってはいけない。",
                    updated_at: "2026-12-29",
                  },
                  {
                    id: "chk-pii",
                    role_scopes: "running-coach",
                    source_label: "不正",
                    content: "連絡先 test@example.com を含むチャンク。",
                    updated_at: "2026-12-29",
                  },
                ] as unknown as readonly T[],
              };
            }
            return {
              results: [
                {
                  id: "chk-rc-002",
                  role_scopes: "running-coach",
                  source_label: "試走",
                  content: "試走はジョグで感覚確認する。",
                  updated_at: "2026-12-29",
                },
              ] as unknown as readonly T[],
            };
          },
        };
        return stmt;
      },
    };

    const provider = createHybridRagKnowledgeProvider({
      db,
      vectorPort: {
        search: vi
          .fn()
          .mockResolvedValueOnce([{ id: "chk-rc-002", score: 0.9 }]),
      },
      limit: 3,
    });
    const bundle = await provider.retrieve({
      roleId: "running-coach",
      queryTerms: ["fatigue"],
      queryText: "膝に張りがある",
    });

    expect(bundle.strategy).toBe("hybrid_rag");
    expect(bundle.retrievedChunks.map((c) => c.id)).toEqual([
      "chk-rc-001",
      "chk-rc-002",
    ]);
    expect(bundle.userMemories).toEqual([]);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const brokenDb: D1DatabaseLike = {
      prepare() {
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
          async all() {
            throw new Error("no such table: knowledge_chunks_fts");
          },
        };
        return stmt;
      },
    };
    const safeBundle = await createHybridRagKnowledgeProvider({
      db: brokenDb,
    }).retrieve({
      roleId: "running-coach",
      queryTerms: [],
      queryText: "疲労",
    });
    expect(safeBundle.retrievedChunks).toEqual([]);
    warnSpy.mockRestore();
  });
});
