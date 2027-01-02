import { DatabaseSync } from "node:sqlite";
import {
  KNOWLEDGE_CORPUS_SEED,
  buildKnowledgeIndexTokens,
} from "../src/shared/knowledge-corpus.ts";
import {
  formatBotEvalSummaryMarkdown,
  formatEvalSummaryMarkdown,
  runDeterministicBotEvals,
  runDeterministicEvals,
  runLiveGeminiSmokeEvals,
} from "../src/worker/eval-runner.ts";

function createInMemoryCorpusD1() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE knowledge_chunks (
      id TEXT PRIMARY KEY,
      role_scopes TEXT NOT NULL,
      source_label TEXT NOT NULL,
      content TEXT NOT NULL,
      search_tokens TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
    );
    CREATE VIRTUAL TABLE knowledge_chunks_fts USING fts5(
      id UNINDEXED,
      search_tokens
    );
  `);
  const insertChunk = db.prepare(
    `INSERT INTO knowledge_chunks (id, role_scopes, source_label, content, search_tokens, updated_at, status)
     VALUES (?, ?, ?, ?, ?, ?, 'active')`,
  );
  const insertFts = db.prepare(
    "INSERT INTO knowledge_chunks_fts (id, search_tokens) VALUES (?, ?)",
  );
  for (const entry of KNOWLEDGE_CORPUS_SEED) {
    const tokens = buildKnowledgeIndexTokens(entry);
    insertChunk.run(
      entry.id,
      entry.roleScopes.join(","),
      entry.sourceLabel,
      entry.content,
      tokens,
      entry.updatedAt,
    );
    insertFts.run(entry.id, tokens);
  }
  return {
    prepare(sql) {
      let bound = [];
      const stmt = {
        bind(...values) {
          bound = values;
          return stmt;
        },
        async first() {
          return db.prepare(sql).get(...bound) ?? null;
        },
        async all() {
          const rows = db.prepare(sql).all(...bound);
          return { results: rows };
        },
        async run() {
          const info = db.prepare(sql).run(...bound);
          return {
            success: true,
            meta: { changes: Number(info.changes ?? 0) },
          };
        },
      };
      return stmt;
    },
  };
}

async function main() {
  const args = process.argv.slice(2);
  const runLive = args.includes("--live");

  const botDb = createInMemoryCorpusD1();
  const botSummary = await runDeterministicBotEvals({ db: botDb });
  console.log(formatBotEvalSummaryMarkdown("deterministic-fts5", botSummary));
  console.log("");

  const detSummary = await runDeterministicEvals();
  console.log(formatEvalSummaryMarkdown("deterministic", detSummary));
  if (botSummary.failed > 0 || detSummary.failed > 0) {
    process.exitCode = 1;
    return;
  }

  if (!runLive) {
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      "GEMINI_API_KEY が未設定のため --live eval を実行できません。",
    );
    process.exitCode = 1;
    return;
  }

  const liveSummary = await runLiveGeminiSmokeEvals({
    apiKey,
    model: process.env.GEMINI_MODEL?.trim() || undefined,
  });
  console.log("");
  console.log(formatEvalSummaryMarkdown("live-gemini", liveSummary));
  if (liveSummary.failed > 0) {
    process.exitCode = 1;
  }
}

await main();
