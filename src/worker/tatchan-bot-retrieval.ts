import {
  CHUNK_ID_RE,
  type KnowledgeChunk,
  type KnowledgeContextBundle,
  MAX_CHUNK_CONTENT_LENGTH,
  MAX_CHUNK_SOURCE_LABEL_LENGTH,
  type MemoryEntry,
  containsForbiddenSeedPattern,
  getTodayIsoDate,
  validateMemoryEntry,
} from "../shared/knowledge-context.ts";
import {
  buildSafeFtsMatchQuery,
  tokenizeForJapaneseSearch,
} from "../shared/knowledge-corpus.ts";
import {
  OWNER_MEMORY_CONTEXT_VERSION,
  OWNER_MEMORY_SEED,
} from "../shared/owner-memory.ts";
import type { BotSourceItem } from "../shared/tatchan-bot.ts";
import type { D1DatabaseLike } from "./billing-repository.ts";

interface ChunkRow {
  readonly id: string;
  readonly source_label: string;
  readonly content: string;
  readonly updated_at: string;
}

const DEFAULT_MAX_MEMORIES = 6;
const DEFAULT_MAX_CHUNKS = 4;

const OVERVIEW_QUERY_RE =
  /どんな人|プロフィール|自己紹介|価値観|大事にして|スタンス|得意|苦手|モットー|理念|ポリシー/;

const GENERIC_QUERY_STOPWORDS = new Set([
  "たっ",
  "っちゃん",
  "ちゃん",
  "教えて",
  "教え",
  "しえて",
  "今日",
  "昨日",
  "明日",
  "今週",
  "来週",
  "毎日",
  "最近",
  "天気",
  "気温",
  "どう",
  "なに",
  "何",
  "どんな",
  "について",
  "つい",
  "いて",
  "感じ",
  "考え",
  "方",
  "こと",
  "もの",
  "ある",
  "いる",
  "それ",
  "これ",
  "その",
  "この",
  "でき",
  "ます",
  "です",
  "か？",
  "かな",
]);

function isPublicActiveOwnerMemory(entry: MemoryEntry, today: string): boolean {
  const validated = validateMemoryEntry(entry);
  if (!validated.ok) {
    return false;
  }
  const m = validated.data;
  if (
    m.namespace !== "owner" ||
    m.ownerUserId !== undefined ||
    m.visibility !== "public" ||
    m.status !== "active" ||
    m.supersededBy !== undefined
  ) {
    return false;
  }
  if (m.ttlExpiresAt !== undefined && m.ttlExpiresAt < today) {
    return false;
  }
  return !containsForbiddenSeedPattern(m.content);
}

const PARTICLE_EDGE_RE =
  /^[のはがをにでともへや]|^[ぁ-ん][ぁ-ん]$|[のはがをにでともへや]$/;

function extractSearchTokens(question: string): readonly string[] {
  const normalized = question.normalize("NFKC").toLowerCase();
  const rawTokens = tokenizeForJapaneseSearch(normalized, 24);
  return rawTokens.filter(
    (token) =>
      token.length >= 2 &&
      !GENERIC_QUERY_STOPWORDS.has(token) &&
      !token.startsWith("たっ") &&
      !PARTICLE_EDGE_RE.test(token),
  );
}

// Also map common Japanese concepts to English memory tags used in owner-memory.ts.
const CONCEPT_TAG_HINTS: readonly {
  readonly pattern: RegExp;
  readonly tags: readonly string[];
}[] = [
  {
    pattern: /ai|人工知能|gemini|gpt|llm|プロンプト|生成/,
    tags: ["ai", "prompt", "llm"],
  },
  {
    pattern:
      /仕組み|自動|効率|ツール|スプレッド|excel|シート|アプリ|サイト|web|ノーコード|開発/,
    tags: [
      "automation",
      "mvp",
      "pragmatic",
      "simplicity",
      "tools",
      "cloudflare",
    ],
  },
  {
    pattern:
      /ラン|走|陸上|ジョグ|マラソン|10km|練習|メニュー|garmin|トラック|ケガ|疲労/,
    tags: ["running", "track", "pace", "injury", "garmin", "training"],
  },
  {
    pattern: /勉強|学習|家庭教師|教え|中学|数学|理科|英語|暗記|なぜ/,
    tags: ["tutor", "learning", "education", "study"],
  },
  {
    pattern: /迷|決|選択|相談|疲|休|仕事|人間関係|価値観|軸|大事/,
    tags: ["values", "decision", "mindset", "career", "counseling", "rest"],
  },
];

function collectHintTags(question: string): ReadonlySet<string> {
  const lower = question.toLowerCase();
  const hints = new Set<string>();
  for (const item of CONCEPT_TAG_HINTS) {
    if (item.pattern.test(lower)) {
      for (const tag of item.tags) {
        hints.add(tag);
      }
    }
  }
  return hints;
}

function scoreOwnerMemory(
  entry: MemoryEntry,
  tokens: readonly string[],
  hintTags: ReadonlySet<string>,
  isOverview: boolean,
): number {
  let score = 0;
  const contentLower = entry.content.normalize("NFKC").toLowerCase();
  const tagsLower = entry.tags.map((t) => t.toLowerCase());

  if (isOverview && entry.roleScopes === "all" && entry.kind === "principle") {
    score += 4;
  }

  for (const hint of hintTags) {
    if (tagsLower.includes(hint)) {
      score += 3;
    }
  }

  for (const token of tokens) {
    if (contentLower.includes(token)) {
      score += 2;
    } else if (tagsLower.some((tag) => tag.includes(token))) {
      score += 1.5;
    }
  }

  if (score > 0 && entry.priority === 1) {
    score += 0.5;
  }
  return score;
}

async function queryD1ChunksAcrossAllScopes(
  db: D1DatabaseLike | undefined,
  semanticTokens: readonly string[],
  limit: number,
): Promise<readonly KnowledgeChunk[]> {
  if (!db || semanticTokens.length === 0) {
    return [];
  }
  const ftsQuery = buildSafeFtsMatchQuery(semanticTokens.join(" "));
  if (!ftsQuery) {
    return [];
  }
  try {
    const stmt = db
      .prepare(
        `SELECT c.id, c.source_label, c.content, c.updated_at
         FROM knowledge_chunks_fts f
         JOIN knowledge_chunks c ON c.rowid = f.rowid
         WHERE knowledge_chunks_fts MATCH ?1
         ORDER BY bm25(knowledge_chunks_fts) ASC, c.id ASC
         LIMIT ?2`,
      )
      .bind(ftsQuery, Math.max(1, Math.min(8, limit)));
    if (typeof stmt.all !== "function") {
      return [];
    }
    const res = await stmt.all<ChunkRow>();
    const rows = Array.isArray(res?.results) ? res.results : [];
    const chunks: KnowledgeChunk[] = [];
    for (const row of rows) {
      if (
        typeof row.id !== "string" ||
        !CHUNK_ID_RE.test(row.id) ||
        typeof row.source_label !== "string" ||
        typeof row.content !== "string"
      ) {
        continue;
      }
      const sourceLabel = row.source_label.trim();
      const content = row.content.trim();
      if (
        !sourceLabel ||
        !content ||
        containsForbiddenSeedPattern(sourceLabel) ||
        containsForbiddenSeedPattern(content)
      ) {
        continue;
      }
      const hay = `${sourceLabel} ${content}`.normalize("NFKC").toLowerCase();
      const hits = semanticTokens.filter((token) => hay.includes(token)).length;
      if (hits === 0) {
        continue;
      }
      chunks.push({
        id: row.id,
        sourceLabel: sourceLabel.slice(0, MAX_CHUNK_SOURCE_LABEL_LENGTH),
        content: content.slice(0, MAX_CHUNK_CONTENT_LENGTH),
        score: hits,
        updatedAt: row.updated_at,
      });
    }
    return chunks;
  } catch {
    // Graceful degradation when FTS5 table is unavailable in local/test DB.
    return [];
  }
}

export interface BotRetrievalResult {
  readonly sources: readonly BotSourceItem[];
  readonly contextBundle: KnowledgeContextBundle;
}

const MEMORY_KIND_LABELS: Readonly<Record<MemoryEntry["kind"], string>> = {
  principle: "考え方・判断軸",
  experience: "実体験",
  fact: "基本情報",
  preference: "好み・スタイル",
  constraint: "大切にしている線引き",
  episode: "エピソード",
};

export async function retrieveTatchanBotContext(params: {
  readonly question: string;
  readonly db?: D1DatabaseLike;
  readonly maxMemories?: number;
  readonly maxChunks?: number;
  readonly todayIsoDate?: string;
}): Promise<BotRetrievalResult> {
  const startedAt = Date.now();
  const maxMemories = params.maxMemories ?? DEFAULT_MAX_MEMORIES;
  const maxChunks = params.maxChunks ?? DEFAULT_MAX_CHUNKS;
  const today = params.todayIsoDate ?? getTodayIsoDate();

  const question = params.question.trim();
  const isOverview = OVERVIEW_QUERY_RE.test(question);
  const tokens = extractSearchTokens(question);
  const hintTags = collectHintTags(question);

  const scoredMemories = OWNER_MEMORY_SEED.filter((entry) =>
    isPublicActiveOwnerMemory(entry, today),
  )
    .map((entry) => ({
      entry,
      score: scoreOwnerMemory(entry, tokens, hintTags, isOverview),
    }))
    .filter((item) => item.score >= 3)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.entry.priority - b.entry.priority ||
        a.entry.id.localeCompare(b.entry.id),
    )
    .slice(0, maxMemories)
    .map((item) => item.entry);

  const retrievedChunks = await queryD1ChunksAcrossAllScopes(
    params.db,
    tokens,
    maxChunks,
  );

  const sources: BotSourceItem[] = [
    ...scoredMemories.map(
      (entry): BotSourceItem => ({
        id: entry.id,
        kind:
          entry.kind === "experience"
            ? "experience"
            : entry.kind === "constraint"
              ? "constraint"
              : "principle",
        label: MEMORY_KIND_LABELS[entry.kind],
        content: entry.content,
      }),
    ),
    ...retrievedChunks.map(
      (chunk): BotSourceItem => ({
        id: chunk.id,
        kind: "knowledge",
        label: chunk.sourceLabel,
        content: chunk.content,
      }),
    ),
  ];

  const contextBundle: KnowledgeContextBundle = {
    contextVersion: `${OWNER_MEMORY_CONTEXT_VERSION}+bot-fts5`,
    strategy: retrievedChunks.length > 0 ? "hybrid_rag" : "static_memory",
    retrievalLatencyMs: Math.max(0, Date.now() - startedAt),
    ownerMemories: scoredMemories,
    userMemories: [],
    retrievedChunks,
    droppedForBudgetCount: 0,
    diagnostics: {
      memoryIds: scoredMemories.map((m) => m.id),
      chunkIds: retrievedChunks.map((c) => c.id),
    },
  };

  return { sources, contextBundle };
}
