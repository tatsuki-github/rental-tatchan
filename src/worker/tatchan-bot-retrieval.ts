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
import type { ShiftRoleId } from "../shared/shifts.ts";
import type {
  BotConversationTurn,
  BotSourceItem,
} from "../shared/tatchan-bot.ts";
import type { D1DatabaseLike } from "./billing-repository.ts";

interface ChunkRow {
  readonly id: string;
  readonly role_scopes?: string;
  readonly source_label: string;
  readonly content: string;
  readonly updated_at: string;
}

const DEFAULT_MAX_MEMORIES = 6;
const DEFAULT_MAX_CHUNKS = 4;
const FTS_CANDIDATE_LIMIT = 20;
const MIN_MEMORY_SCORE = 3;
const MIN_CHUNK_SCORE = 2;

const OVERVIEW_QUERY_RE =
  /どんな人|プロフィール|自己紹介|価値観|大事にして|スタンス|得意|苦手|モットー|理念|ポリシー/;

const FOLLOW_UP_HINT_RE =
  /^(?:もう少し|もっと|具体的|例えば|たとえば|例外|他に|ほかにも|なぜ|どうして|それで|その場合|具体的に|コツは|違いは|理由は|どうやって|どうやる|それ)/;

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
  "考え方",
  "意識",
  "方法",
  "コツ",
  "大事",
  "生活",
  "普段",
  "タイミング",
  "取り入れ",
  "使い",
  "使う",
  "具体",
  "具体的",
  "具体的に",
  "質問",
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
  "する",
  "して",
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

const PHRASE_RE = /[\p{Script=Han}\p{Script=Katakana}ーA-Za-z0-9]{3,16}/gu;

// Strip high-noise conversational phrases BEFORE 2-gram slicing so e.g. "タイミング"
// does not emit "タイ" (which falsely matches "スタイル").
const NOISE_PHRASE_RE =
  /タイミング|取り入れ(?:るなら|る|て|たい|方|よう|た)?|教えて(?:ほしい|ください|くれ|もらえる)?|具体的に?|について|考え方|意識して(?:いる|みる)?|普段の|(?<![\p{Script=Han}])生活(?![\p{Script=Han}])/gu;

function extractSearchTokens(question: string): readonly string[] {
  const normalized = question
    .normalize("NFKC")
    .toLowerCase()
    .replace(NOISE_PHRASE_RE, " ");
  const rawTokens = tokenizeForJapaneseSearch(normalized, 28);
  return rawTokens.filter(
    (token) =>
      token.length >= 2 &&
      !GENERIC_QUERY_STOPWORDS.has(token) &&
      !token.startsWith("たっ") &&
      !PARTICLE_EDGE_RE.test(token),
  );
}

function extractKeyPhrases(question: string): readonly string[] {
  const normalized = question
    .normalize("NFKC")
    .toLowerCase()
    .replace(NOISE_PHRASE_RE, " ");
  const out: string[] = [];
  const seen = new Set<string>();
  for (const match of normalized.matchAll(PHRASE_RE)) {
    const phrase = match[0];
    if (
      phrase.length < 3 ||
      phrase === "たっちゃん" ||
      GENERIC_QUERY_STOPWORDS.has(phrase) ||
      seen.has(phrase)
    ) {
      continue;
    }
    seen.add(phrase);
    out.push(phrase);
    if (out.length >= 8) {
      break;
    }
  }
  return out;
}

// Map common Japanese concepts to English memory tags and role scopes.
const CONCEPT_TAG_HINTS: readonly {
  readonly pattern: RegExp;
  readonly role: ShiftRoleId;
  readonly tags: readonly string[];
}[] = [
  {
    pattern: /ai|人工知能|gemini|gpt|llm|プロンプト|生成/,
    role: "automation-engineer",
    tags: ["ai", "prompt", "llm"],
  },
  {
    pattern:
      /仕組み|自動|効率|ツール|スプレッド|excel|シート|アプリ|サイト|web|ノーコード|開発|テスト|移行|障害|設計|rag|api/,
    role: "automation-engineer",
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
      /ラン|走|陸上|ジョグ|マラソン|10km|練習|メニュー|garmin|トラック|ケガ|故障|疲労|痛み|駅伝|中強度|暑熱|貧血|シューズ|レース|大会/,
    role: "running-coach",
    tags: ["running", "track", "pace", "injury", "garmin", "training"],
  },
  {
    pattern:
      /勉強|学習|家庭教師|教え(?!て(?:$|[\s。、！？!?]|ほし|くれ|くだ))|中学|数学|理科|英語|暗記|なぜ|テスト|指導/,
    role: "whyly-tutor",
    tags: ["tutor", "learning", "education", "study"],
  },
  {
    pattern:
      /迷|決|選択|相談|疲|休|仕事|人間関係|価値観|軸|大事|睡眠|寝|昼寝|カフェイン|有休|お金|貯蓄|生活費|転職/,
    role: "life-counselor",
    tags: ["values", "decision", "mindset", "career", "counseling", "rest"],
  },
];

function collectConceptHints(question: string): {
  readonly tags: ReadonlySet<string>;
  readonly roles: ReadonlySet<ShiftRoleId>;
} {
  const lower = question.toLowerCase();
  const tags = new Set<string>();
  const roles = new Set<ShiftRoleId>();
  for (const item of CONCEPT_TAG_HINTS) {
    if (item.pattern.test(lower)) {
      roles.add(item.role);
      for (const tag of item.tags) {
        tags.add(tag);
      }
    }
  }
  return { tags, roles };
}

function isRoleAllowed(
  scopes: readonly string[] | "all",
  hintRoles: ReadonlySet<ShiftRoleId>,
): boolean {
  if (hintRoles.size === 0 || scopes === "all" || scopes.length === 0) {
    return true;
  }
  if (scopes.some((s) => hintRoles.has(s as ShiftRoleId))) {
    return true;
  }
  // Keep multi-scope (core) items; exclude single-scope items from an unrelated domain.
  return scopes.length > 1;
}

function getRoleBoost(
  scopes: readonly string[] | "all",
  hintRoles: ReadonlySet<ShiftRoleId>,
): number {
  if (hintRoles.size === 0 || scopes === "all" || scopes.length === 0) {
    return 0;
  }
  return scopes.some((s) => hintRoles.has(s as ShiftRoleId)) ? 4 : 0;
}

function getPreviousUserTurn(
  question: string,
  primaryTokenCount: number,
  history?: readonly BotConversationTurn[],
): string | null {
  if (!history || history.length === 0) {
    return null;
  }
  const trimmed = question.trim();
  const isExplicitFollowUp =
    FOLLOW_UP_HINT_RE.test(trimmed) || primaryTokenCount === 0;
  if (!isExplicitFollowUp) {
    return null;
  }
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const turn = history[i];
    if (turn?.role === "user" && turn.text.trim() !== trimmed) {
      return turn.text.trim();
    }
  }
  return null;
}

function scoreOwnerMemory(
  entry: MemoryEntry,
  tokens: readonly string[],
  phrases: readonly string[],
  contextTokens: readonly string[],
  hintTags: ReadonlySet<string>,
  hintRoles: ReadonlySet<ShiftRoleId>,
  isOverview: boolean,
  allowConceptOnlyFallback = false,
): number {
  let score = 0;
  const contentLower = entry.content.normalize("NFKC").toLowerCase();
  const tagsLower = entry.tags.map((t) => t.toLowerCase());

  if (isOverview && entry.roleScopes === "all" && entry.kind === "principle") {
    score += 4;
  }

  let matchedQuery = false;
  for (const phrase of phrases) {
    if (contentLower.includes(phrase)) {
      score += 5;
      matchedQuery = true;
    }
  }

  for (const token of tokens) {
    if (contentLower.includes(token)) {
      score += 2;
      matchedQuery = true;
    } else if (tagsLower.some((tag) => tag.includes(token))) {
      score += 1.5;
      matchedQuery = true;
    }
  }

  for (const ctxToken of contextTokens) {
    if (contentLower.includes(ctxToken)) {
      score += 0.8;
      matchedQuery = true;
    }
  }

  // Only award concept-tag hint boost when the memory matches a query term, is an overview query,
  // or runs as a strict fallback when both primary passes returned 0 items.
  if (matchedQuery || isOverview || allowConceptOnlyFallback) {
    for (const hint of hintTags) {
      if (tagsLower.includes(hint)) {
        score += 2.5;
        break;
      }
    }
  }

  if (score > 0 && entry.priority === 1) {
    score += 0.5;
  }
  if (score > 0) {
    if (!isRoleAllowed(entry.roleScopes, hintRoles)) {
      return 0;
    }
    score += getRoleBoost(entry.roleScopes, hintRoles);
  }
  return score;
}

interface ScoredChunk {
  readonly chunk: KnowledgeChunk;
  readonly score: number;
}

function scoreKnowledgeChunk(
  sourceLabel: string,
  content: string,
  tokens: readonly string[],
  phrases: readonly string[],
  contextTokens: readonly string[],
  hasDomainMatch: boolean,
): number {
  const labelLower = sourceLabel.normalize("NFKC").toLowerCase();
  const contentLower = content.normalize("NFKC").toLowerCase();
  let score = 0;
  let primaryTokenHits = 0;

  for (const phrase of phrases) {
    if (labelLower.includes(phrase)) {
      score += 10;
      primaryTokenHits += 2;
    } else if (contentLower.includes(phrase)) {
      score += 6;
      primaryTokenHits += 1;
    }
  }

  for (const token of tokens) {
    if (labelLower.includes(token)) {
      score += 6;
      primaryTokenHits += 1;
    } else if (contentLower.includes(token)) {
      score += 1.5;
      primaryTokenHits += 1;
    }
  }

  let ctxHits = 0;
  for (const ctxToken of contextTokens) {
    if (labelLower.includes(ctxToken)) {
      score += 1.5;
      ctxHits += 1;
    } else if (contentLower.includes(ctxToken)) {
      score += 0.75;
      ctxHits += 1;
    }
  }

  if (primaryTokenHits === 0 && ctxHits === 0) {
    return 0;
  }
  // Avoid false positives when a long unrelated query hits only one accidental 2-gram token.
  if (
    ctxHits === 0 &&
    tokens.length >= 4 &&
    primaryTokenHits === 1 &&
    !hasDomainMatch &&
    !phrases.some((p) => labelLower.includes(p) || contentLower.includes(p))
  ) {
    return 0;
  }
  return score;
}

async function queryD1ChunksAcrossAllScopes(
  db: D1DatabaseLike | undefined,
  semanticTokens: readonly string[],
  phrases: readonly string[],
  contextTokens: readonly string[],
  hintRoles: ReadonlySet<ShiftRoleId>,
  limit: number,
): Promise<readonly ScoredChunk[]> {
  const mergedTokens = Array.from(
    new Set([...semanticTokens, ...contextTokens]),
  );
  if (!db || mergedTokens.length === 0) {
    return [];
  }
  const ftsQuery = buildSafeFtsMatchQuery(mergedTokens.join(" "));
  if (!ftsQuery) {
    return [];
  }
  try {
    const stmt = db
      .prepare(
        `SELECT c.id, c.role_scopes, c.source_label, c.content, c.updated_at
         FROM knowledge_chunks_fts f
         JOIN knowledge_chunks c ON c.id = f.id
         WHERE knowledge_chunks_fts MATCH ?1 AND c.status = 'active'
         ORDER BY bm25(knowledge_chunks_fts) ASC, c.id ASC
         LIMIT ?2`,
      )
      .bind(ftsQuery, Math.max(FTS_CANDIDATE_LIMIT, limit * 5));
    if (typeof stmt.all !== "function") {
      return [];
    }
    const res = await stmt.all<ChunkRow>();
    const rows = Array.isArray(res?.results) ? res.results : [];
    const scored: ScoredChunk[] = [];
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
      const rowScopes =
        typeof row.role_scopes === "string"
          ? row.role_scopes
              .split(",")
              .map((s: string) => s.trim())
              .filter(Boolean)
          : [];
      if (!isRoleAllowed(rowScopes, hintRoles)) {
        continue;
      }
      const hasDomainMatch = rowScopes.some((s: string) =>
        hintRoles.has(s as ShiftRoleId),
      );
      const baseScore = scoreKnowledgeChunk(
        sourceLabel,
        content,
        semanticTokens,
        phrases,
        contextTokens,
        hasDomainMatch,
      );
      if (baseScore < MIN_CHUNK_SCORE) {
        continue;
      }
      const score = baseScore + getRoleBoost(rowScopes, hintRoles);
      if (score < MIN_CHUNK_SCORE) {
        continue;
      }
      scored.push({
        score,
        chunk: {
          id: row.id,
          sourceLabel: sourceLabel.slice(0, MAX_CHUNK_SOURCE_LABEL_LENGTH),
          content: content.slice(0, MAX_CHUNK_CONTENT_LENGTH),
          score,
          updatedAt: row.updated_at,
        },
      });
    }
    return scored
      .sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id))
      .slice(0, Math.max(1, Math.min(8, limit)));
  } catch {
    // Graceful degradation when FTS5 table is unavailable in local/test DB.
    return [];
  }
}

export interface BotRetrievalResult {
  readonly sources: readonly BotSourceItem[];
  readonly contextBundle: KnowledgeContextBundle;
  readonly topScore: number;
}

const MEMORY_KIND_LABELS: Readonly<Record<MemoryEntry["kind"], string>> = {
  principle: "考え方・判断軸",
  experience: "実体験",
  fact: "基本情報",
  preference: "好み・スタイル",
  constraint: "大切にしている線引き",
  episode: "エピソード",
};

interface ScoredSourceItem {
  readonly score: number;
  readonly item: BotSourceItem;
}

export async function retrieveTatchanBotContext(params: {
  readonly question: string;
  readonly history?: readonly BotConversationTurn[];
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
  const phrases = extractKeyPhrases(question);
  const prevUserText = getPreviousUserTurn(
    question,
    tokens.length,
    params.history,
  );
  const contextTokens = prevUserText
    ? extractSearchTokens(prevUserText).filter((t) => !tokens.includes(t))
    : [];
  const { tags: hintTags, roles: hintRoles } = collectConceptHints(
    prevUserText ? `${question} ${prevUserText}` : question,
  );

  const scoredMemoryItems = OWNER_MEMORY_SEED.filter((entry) =>
    isPublicActiveOwnerMemory(entry, today),
  )
    .map((entry) => ({
      entry,
      score: scoreOwnerMemory(
        entry,
        tokens,
        phrases,
        contextTokens,
        hintTags,
        hintRoles,
        isOverview,
      ),
    }))
    .filter((item) => item.score >= MIN_MEMORY_SCORE)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.entry.priority - b.entry.priority ||
        a.entry.id.localeCompare(b.entry.id),
    )
    .slice(0, maxMemories);

  const scoredChunkItems = await queryD1ChunksAcrossAllScopes(
    params.db,
    tokens,
    phrases,
    contextTokens,
    hintRoles,
    maxChunks,
  );

  // Two-stage retrieval: only fall back to concept-tag-only owner memories when
  // both literal memory search and FTS5 chunk search returned zero items.
  const finalMemoryItems =
    scoredMemoryItems.length === 0 &&
    scoredChunkItems.length === 0 &&
    hintTags.size > 0
      ? OWNER_MEMORY_SEED.filter((entry) =>
          isPublicActiveOwnerMemory(entry, today),
        )
          .map((entry) => ({
            entry,
            score: scoreOwnerMemory(
              entry,
              tokens,
              phrases,
              contextTokens,
              hintTags,
              hintRoles,
              isOverview,
              true,
            ),
          }))
          .filter((item) => item.score >= MIN_MEMORY_SCORE)
          .sort(
            (a, b) =>
              b.score - a.score ||
              a.entry.priority - b.entry.priority ||
              a.entry.id.localeCompare(b.entry.id),
          )
          .slice(0, maxMemories)
      : scoredMemoryItems;

  // Merge owner memories and knowledge chunks on the SAME score axis so high-relevance
  // D1 chunks (e.g. specific judgment principles) aren't buried behind generic memories.
  const combined: ScoredSourceItem[] = [
    ...finalMemoryItems.map(({ entry, score }) => ({
      score,
      item: {
        id: entry.id,
        kind: (entry.kind === "experience"
          ? "experience"
          : entry.kind === "constraint"
            ? "constraint"
            : "principle") as BotSourceItem["kind"],
        label: MEMORY_KIND_LABELS[entry.kind],
        content: entry.content,
      },
    })),
    ...scoredChunkItems.map(({ chunk, score }) => ({
      score,
      item: {
        id: chunk.id,
        kind: "knowledge" as const,
        label: chunk.sourceLabel,
        content: chunk.content,
      },
    })),
  ].sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id));

  const ownerMemories = finalMemoryItems.map((m) => m.entry);
  const retrievedChunks = scoredChunkItems.map((c) => c.chunk);
  const sources = combined.map((c) => c.item);
  const topScore = combined[0]?.score ?? 0;

  const contextBundle: KnowledgeContextBundle = {
    contextVersion: `${OWNER_MEMORY_CONTEXT_VERSION}+bot-fts5-v2`,
    strategy: retrievedChunks.length > 0 ? "hybrid_rag" : "static_memory",
    retrievalLatencyMs: Math.max(0, Date.now() - startedAt),
    ownerMemories,
    userMemories: [],
    retrievedChunks,
    droppedForBudgetCount: 0,
    diagnostics: {
      memoryIds: ownerMemories.map((m) => m.id),
      chunkIds: retrievedChunks.map((c) => c.id),
    },
  };

  return { sources, contextBundle, topScore };
}
