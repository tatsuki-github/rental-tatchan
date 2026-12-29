import {
  CHUNK_ID_RE,
  DEFAULT_MAX_KNOWLEDGE_CHARS,
  type KnowledgeChunk,
  type KnowledgeContextBundle,
  type KnowledgeContextProvider,
  type KnowledgeQuery,
  MAX_CHUNK_CONTENT_LENGTH,
  MAX_CHUNK_SOURCE_LABEL_LENGTH,
  containsForbiddenSeedPattern,
} from "../shared/knowledge-context.ts";
import {
  type KnowledgeCorpusEntry,
  buildSafeFtsMatchQuery,
} from "../shared/knowledge-corpus.ts";
import type { ShiftRoleId } from "../shared/shifts.ts";
import type { D1DatabaseLike } from "./billing-repository.ts";
import { formatKnowledgeChunkLine } from "./prompt-context.ts";

export interface VectorSearchHit {
  readonly id: string;
  readonly score: number;
}

/**
 * Adapter port for plugging in Cloudflare Vectorize (or another embedding store) later
 * without changing shift handlers or prompt formatting.
 */
export interface VectorSearchPort {
  search(params: {
    readonly roleId: ShiftRoleId;
    readonly queryText: string;
    readonly limit: number;
  }): Promise<readonly VectorSearchHit[]>;
}

interface ChunkRow {
  readonly id: string;
  readonly role_scopes: string;
  readonly source_label: string;
  readonly content: string;
  readonly updated_at: string;
}

const RRF_K = 60;
const DEFAULT_CHUNK_LIMIT = 3;
const HYBRID_RAG_VERSION = "rag-fts5-v1";

function isRoleAllowed(roleScopesCsv: string, roleId: ShiftRoleId): boolean {
  if (roleScopesCsv === "all") {
    return true;
  }
  return roleScopesCsv
    .split(",")
    .map((part) => part.trim())
    .includes(roleId);
}

async function queryAllRows<T>(
  db: D1DatabaseLike,
  sql: string,
  values: readonly unknown[],
): Promise<readonly T[]> {
  const prepared = db.prepare(sql).bind(...values);
  if (typeof prepared.all === "function") {
    const res = await prepared.all<T>();
    return Array.isArray(res?.results) ? res.results : [];
  }
  return [];
}

function toSafeChunk(row: ChunkRow, score: number): KnowledgeChunk | null {
  if (
    typeof row.id !== "string" ||
    !CHUNK_ID_RE.test(row.id) ||
    typeof row.source_label !== "string" ||
    typeof row.content !== "string"
  ) {
    return null;
  }
  const sourceLabel = row.source_label.trim();
  const content = row.content.trim();
  if (
    sourceLabel.length === 0 ||
    content.length === 0 ||
    containsForbiddenSeedPattern(sourceLabel) ||
    containsForbiddenSeedPattern(content)
  ) {
    return null;
  }
  return {
    id: row.id,
    sourceLabel: sourceLabel.slice(0, MAX_CHUNK_SOURCE_LABEL_LENGTH),
    content: content.slice(0, MAX_CHUNK_CONTENT_LENGTH),
    score: Number.isFinite(score) ? score : 0,
    updatedAt: row.updated_at,
  };
}

export function mergeWithRrf(params: {
  readonly lexicalRankedIds: readonly string[];
  readonly vectorHits: readonly VectorSearchHit[];
}): readonly { readonly id: string; readonly score: number }[] {
  const scores = new Map<string, number>();

  const seenLexical = new Set<string>();
  let lexicalRank = 0;
  for (const id of params.lexicalRankedIds) {
    if (!id || seenLexical.has(id)) continue;
    seenLexical.add(id);
    lexicalRank += 1;
    scores.set(id, (scores.get(id) ?? 0) + 1 / (RRF_K + lexicalRank));
  }

  const seenVector = new Set<string>();
  let vectorRank = 0;
  const sortedVector = [...params.vectorHits]
    .filter((hit) => Number.isFinite(hit.score))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  for (const hit of sortedVector) {
    if (!hit.id || seenVector.has(hit.id)) continue;
    seenVector.add(hit.id);
    vectorRank += 1;
    scores.set(hit.id, (scores.get(hit.id) ?? 0) + 1 / (RRF_K + vectorRank));
  }

  return [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export function createHybridRagKnowledgeProvider(options: {
  readonly db: D1DatabaseLike;
  readonly vectorPort?: VectorSearchPort;
  readonly limit?: number;
  readonly contextVersion?: string;
}): KnowledgeContextProvider {
  const limit = options.limit ?? DEFAULT_CHUNK_LIMIT;
  const contextVersion = options.contextVersion ?? HYBRID_RAG_VERSION;

  return {
    strategy: "hybrid_rag",
    async retrieve(query: KnowledgeQuery): Promise<KnowledgeContextBundle> {
      const startedAt = Date.now();
      const rawText = query.queryText?.trim() ?? "";
      const ftsQuery =
        rawText.length > 0 ? buildSafeFtsMatchQuery(rawText) : null;

      if (!ftsQuery && !options.vectorPort) {
        return {
          contextVersion,
          strategy: "hybrid_rag",
          retrievalLatencyMs: 0,
          ownerMemories: [],
          userMemories: [],
          retrievedChunks: [],
          droppedForBudgetCount: 0,
          diagnostics: { memoryIds: [], chunkIds: [] },
        };
      }

      try {
        const [lexicalRows, vectorHits] = await Promise.all([
          ftsQuery
            ? queryAllRows<ChunkRow>(
                options.db,
                `SELECT c.id, c.role_scopes, c.source_label, c.content, c.updated_at
                 FROM knowledge_chunks_fts f
                 JOIN knowledge_chunks c ON c.id = f.id
                 WHERE knowledge_chunks_fts MATCH ?1
                   AND c.status = 'active'
                   AND (c.role_scopes = 'all' OR (',' || c.role_scopes || ',') LIKE '%,' || ?3 || ',%')
                 ORDER BY bm25(knowledge_chunks_fts) ASC
                 LIMIT ?2`,
                [ftsQuery, Math.max(limit * 3, 6), query.roleId],
              )
            : Promise.resolve([]),
          options.vectorPort && rawText.length > 0
            ? options.vectorPort
                .search({
                  roleId: query.roleId,
                  queryText: rawText,
                  limit: limit * 2,
                })
                .catch(() => [] as readonly VectorSearchHit[])
            : Promise.resolve([] as readonly VectorSearchHit[]),
        ]);

        const rowById = new Map<string, ChunkRow>();
        const lexicalRankedIds: string[] = [];
        for (const row of lexicalRows) {
          if (isRoleAllowed(row.role_scopes, query.roleId)) {
            rowById.set(row.id, row);
            lexicalRankedIds.push(row.id);
          }
        }

        // Fetch any vector-only candidate IDs missing from lexical results.
        const missingVectorIds = Array.from(
          new Set(
            vectorHits
              .map((h) => h.id)
              .filter((id) => CHUNK_ID_RE.test(id) && !rowById.has(id)),
          ),
        ).slice(0, limit * 2);

        if (missingVectorIds.length > 0) {
          const placeholders = missingVectorIds
            .map((_, idx) => `?${idx + 1}`)
            .join(", ");
          const roleParamIndex = missingVectorIds.length + 1;
          const extraRows = await queryAllRows<ChunkRow>(
            options.db,
            `SELECT id, role_scopes, source_label, content, updated_at
             FROM knowledge_chunks
             WHERE status = 'active'
               AND (role_scopes = 'all' OR (',' || role_scopes || ',') LIKE '%,' || ?${roleParamIndex} || ',%')
               AND id IN (${placeholders})`,
            [...missingVectorIds, query.roleId],
          );
          for (const row of extraRows) {
            if (isRoleAllowed(row.role_scopes, query.roleId)) {
              rowById.set(row.id, row);
            }
          }
        }

        const fused = mergeWithRrf({ lexicalRankedIds, vectorHits });
        const maxChars = query.maxKnowledgeChars ?? DEFAULT_MAX_KNOWLEDGE_CHARS;
        const selected: KnowledgeChunk[] = [];
        let usedChars = 0;
        let droppedForBudgetCount = 0;

        for (const ranked of fused) {
          if (selected.length >= limit) {
            break;
          }
          const row = rowById.get(ranked.id);
          if (!row) continue;
          const chunk = toSafeChunk(row, ranked.score);
          if (!chunk) continue;
          const cost = formatKnowledgeChunkLine(chunk).length;
          if (usedChars + cost > maxChars) {
            droppedForBudgetCount += 1;
            continue;
          }
          selected.push(chunk);
          usedChars += cost;
        }

        return {
          contextVersion,
          strategy: "hybrid_rag",
          retrievalLatencyMs: Math.max(0, Date.now() - startedAt),
          ownerMemories: [],
          userMemories: [],
          retrievedChunks: selected,
          droppedForBudgetCount,
          diagnostics: {
            memoryIds: [],
            chunkIds: selected.map((c) => c.id),
          },
        };
      } catch (err: unknown) {
        console.warn(
          JSON.stringify({
            event: "hybrid_rag_degraded",
            roleId: query.roleId,
            errorName: err instanceof Error ? err.name : "UnknownError",
          }),
        );
        return {
          contextVersion,
          strategy: "hybrid_rag",
          retrievalLatencyMs: Math.max(0, Date.now() - startedAt),
          ownerMemories: [],
          userMemories: [],
          retrievedChunks: [],
          droppedForBudgetCount: 0,
          diagnostics: { memoryIds: [], chunkIds: [] },
        };
      }
    },
  };
}

export type { KnowledgeCorpusEntry };
