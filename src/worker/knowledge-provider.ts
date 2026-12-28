import {
  CHUNK_ID_RE,
  DEFAULT_MAX_KNOWLEDGE_CHARS,
  DEFAULT_MAX_OWNER_MEMORY_CHARS,
  DEFAULT_MAX_USER_MEMORY_CHARS,
  type KnowledgeChunk,
  type KnowledgeContextBundle,
  type KnowledgeContextProvider,
  type KnowledgeQuery,
  MAX_CHUNK_CONTENT_LENGTH,
  MAX_CHUNK_SOURCE_LABEL_LENGTH,
  MEMORY_ID_RE,
  type MemoryEntry,
  SHIFT_USER_MEMORY_POLICY,
  containsForbiddenSeedPattern,
  getTodayIsoDate,
  isMemoryAccessibleForScope,
  validateMemoryEntry,
} from "../shared/knowledge-context.ts";
import {
  OWNER_MEMORY_CONTEXT_VERSION,
  OWNER_MEMORY_SEED,
} from "../shared/owner-memory.ts";
import {
  formatKnowledgeChunkLine,
  formatMemoryEntryLine,
} from "./prompt-context.ts";

const DEFAULT_PROVIDER_TIMEOUT_MS = 5_000;

function countTagMatches(
  entry: MemoryEntry,
  queryTerms: ReadonlySet<string>,
): number {
  if (queryTerms.size === 0) {
    return 0;
  }
  let matches = 0;
  const seen = new Set<string>();
  for (const tag of entry.tags) {
    const normalized = tag.toLowerCase();
    if (!seen.has(normalized) && queryTerms.has(normalized)) {
      seen.add(normalized);
      matches += 1;
    }
  }
  return matches;
}

function sortMemoriesDeterministically(
  entries: readonly MemoryEntry[],
  normalizedTerms: ReadonlySet<string>,
): readonly MemoryEntry[] {
  return [...entries].sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    const matchDiff =
      countTagMatches(b, normalizedTerms) - countTagMatches(a, normalizedTerms);
    if (matchDiff !== 0) {
      return matchDiff;
    }
    if (a.updatedAt !== b.updatedAt) {
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    return a.id.localeCompare(b.id);
  });
}

function normalizeScore(score: number): number {
  return Number.isFinite(score) ? score : Number.NEGATIVE_INFINITY;
}

function sanitizeChunk(chunk: KnowledgeChunk): KnowledgeChunk | null {
  if (
    typeof chunk.id !== "string" ||
    !CHUNK_ID_RE.test(chunk.id) ||
    typeof chunk.sourceLabel !== "string" ||
    typeof chunk.content !== "string" ||
    chunk.content.trim().length === 0
  ) {
    return null;
  }
  const rawSourceLabel = chunk.sourceLabel.trim();
  const rawContent = chunk.content.trim();
  if (
    rawSourceLabel.length === 0 ||
    rawContent.length === 0 ||
    containsForbiddenSeedPattern(rawSourceLabel) ||
    containsForbiddenSeedPattern(rawContent)
  ) {
    return null;
  }
  const sourceLabel = rawSourceLabel.slice(0, MAX_CHUNK_SOURCE_LABEL_LENGTH);
  const content = rawContent.slice(0, MAX_CHUNK_CONTENT_LENGTH);
  return {
    ...chunk,
    sourceLabel,
    content,
    score: normalizeScore(chunk.score),
  };
}

function selectWithinCharBudget<T>(
  items: readonly T[],
  maxChars: number,
  measure: (item: T) => number,
): { readonly selected: readonly T[]; readonly droppedCount: number } {
  const safeMax = Number.isFinite(maxChars) && maxChars > 0 ? maxChars : 0;
  const selected: T[] = [];
  let usedChars = 0;
  let droppedCount = 0;

  for (const item of items) {
    const cost = measure(item);
    if (usedChars + cost > safeMax) {
      droppedCount += 1;
      continue;
    }
    selected.push(item);
    usedChars += cost;
  }

  return { selected, droppedCount };
}

function dedupeById<T extends { readonly id: string }>(
  items: readonly T[],
): readonly T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function sanitizeDroppedCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

async function retrieveWithTimeout(
  provider: KnowledgeContextProvider,
  query: KnowledgeQuery,
  timeoutMs: number,
): Promise<KnowledgeContextBundle> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return provider.retrieve(query);
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      provider.retrieve(query),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Knowledge provider timeout")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export interface StaticOwnerMemoryProviderOptions {
  readonly contextVersion?: string;
  readonly nowIsoDate?: () => string;
}

export function createStaticOwnerMemoryProvider(
  seedEntries: readonly MemoryEntry[] = OWNER_MEMORY_SEED,
  options: StaticOwnerMemoryProviderOptions = {},
): KnowledgeContextProvider {
  const contextVersion = options.contextVersion ?? OWNER_MEMORY_CONTEXT_VERSION;
  const getNowDate = options.nowIsoDate ?? (() => getTodayIsoDate());

  return {
    strategy: "static_memory",
    async retrieve(query: KnowledgeQuery): Promise<KnowledgeContextBundle> {
      const startedAt = Date.now();
      const today = getNowDate();
      const normalizedTerms = new Set(
        query.queryTerms
          .map((term) => term.trim().toLowerCase())
          .filter((term) => term.length > 0),
      );

      // Phase 1 strictly serves public owner memories; userScope fails closed to [].
      const eligible = seedEntries.filter((entry) =>
        isMemoryAccessibleForScope(
          entry,
          { namespace: "owner", roleId: query.roleId },
          today,
        ),
      );
      const ranked = sortMemoriesDeterministically(eligible, normalizedTerms);
      const { selected, droppedCount } = selectWithinCharBudget(
        ranked,
        query.maxOwnerMemoryChars ?? DEFAULT_MAX_OWNER_MEMORY_CHARS,
        (entry) => formatMemoryEntryLine(entry).length,
      );

      return {
        contextVersion,
        strategy: "static_memory",
        retrievalLatencyMs: Math.max(0, Date.now() - startedAt),
        ownerMemories: selected,
        userMemories: [],
        retrievedChunks: [],
        droppedForBudgetCount: droppedCount,
        diagnostics: {
          memoryIds: selected
            .map((entry) => entry.id)
            .filter((id) => MEMORY_ID_RE.test(id)),
          chunkIds: [],
        },
      };
    },
  };
}

export interface CompositeKnowledgeProviderOptions {
  readonly contextVersion?: string;
  readonly nowIsoDate?: () => string;
  readonly perProviderTimeoutMs?: number;
}

export function createCompositeKnowledgeProvider(
  providers: readonly KnowledgeContextProvider[],
  options: CompositeKnowledgeProviderOptions = {},
): KnowledgeContextProvider {
  const getNowDate = options.nowIsoDate ?? (() => getTodayIsoDate());
  const timeoutMs = options.perProviderTimeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;

  return {
    strategy: "composite",
    async retrieve(query: KnowledgeQuery): Promise<KnowledgeContextBundle> {
      const startedAt = Date.now();
      const today = getNowDate();
      const normalizedTerms = new Set(
        query.queryTerms
          .map((term) => term.trim().toLowerCase())
          .filter((term) => term.length > 0),
      );

      const results = await Promise.allSettled(
        providers.map((provider) =>
          retrieveWithTimeout(provider, query, timeoutMs),
        ),
      );

      const mergedOwner: MemoryEntry[] = [];
      const mergedUser: MemoryEntry[] = [];
      const mergedChunks: KnowledgeChunk[] = [];
      const versions: string[] = [];
      let upstreamDropped = 0;

      const userMemoryAllowed =
        SHIFT_USER_MEMORY_POLICY[query.roleId] === "opt_in" &&
        typeof query.userScope?.authenticatedUserId === "string" &&
        query.userScope.authenticatedUserId.trim().length > 0;
      const authUserId = userMemoryAllowed
        ? (query.userScope?.authenticatedUserId ?? null)
        : null;

      for (let i = 0; i < results.length; i += 1) {
        const result = results[i];
        const provider = providers[i];
        if (!result || result.status === "rejected") {
          console.warn(
            JSON.stringify({
              event: "knowledge_provider_degraded",
              strategy: provider?.strategy ?? "unknown",
              errorName:
                result && result.reason instanceof Error
                  ? result.reason.name
                  : "UnknownError",
            }),
          );
          continue;
        }
        const bundle = result.value;
        versions.push(bundle.contextVersion);
        upstreamDropped += sanitizeDroppedCount(bundle.droppedForBudgetCount);

        // Post-merge zero-trust ACL re-enforcement: never trust child adapters blindly.
        const ownerCandidates = Array.isArray(bundle.ownerMemories)
          ? bundle.ownerMemories
          : [];
        for (const rawEntry of ownerCandidates) {
          const validated = validateMemoryEntry(rawEntry);
          if (
            validated.ok &&
            !containsForbiddenSeedPattern(validated.data.content) &&
            isMemoryAccessibleForScope(
              validated.data,
              { namespace: "owner", roleId: query.roleId },
              today,
            )
          ) {
            mergedOwner.push(validated.data);
          }
        }

        if (userMemoryAllowed && authUserId !== null) {
          const userCandidates = Array.isArray(bundle.userMemories)
            ? bundle.userMemories
            : [];
          for (const rawEntry of userCandidates) {
            const validated = validateMemoryEntry(rawEntry);
            if (
              validated.ok &&
              !containsForbiddenSeedPattern(validated.data.content) &&
              isMemoryAccessibleForScope(
                validated.data,
                {
                  namespace: "user",
                  roleId: query.roleId,
                  authenticatedUserId: authUserId,
                },
                today,
              )
            ) {
              mergedUser.push(validated.data);
            }
          }
        }

        const chunkCandidates = Array.isArray(bundle.retrievedChunks)
          ? bundle.retrievedChunks
          : [];
        for (const rawChunk of chunkCandidates) {
          const sanitized = sanitizeChunk(rawChunk);
          if (sanitized !== null) {
            mergedChunks.push(sanitized);
          }
        }
      }

      // Sort BEFORE deduplicating so higher-ranked / fresher duplicates win.
      const ownerSelection = selectWithinCharBudget(
        dedupeById(sortMemoriesDeterministically(mergedOwner, normalizedTerms)),
        query.maxOwnerMemoryChars ?? DEFAULT_MAX_OWNER_MEMORY_CHARS,
        (entry) => formatMemoryEntryLine(entry).length,
      );
      const userSelection = selectWithinCharBudget(
        dedupeById(sortMemoriesDeterministically(mergedUser, normalizedTerms)),
        query.maxUserMemoryChars ?? DEFAULT_MAX_USER_MEMORY_CHARS,
        (entry) => formatMemoryEntryLine(entry).length,
      );
      const sortedChunks = dedupeById(
        [...mergedChunks].sort(
          (a, b) =>
            normalizeScore(b.score) - normalizeScore(a.score) ||
            a.id.localeCompare(b.id),
        ),
      );
      const chunkSelection = selectWithinCharBudget(
        sortedChunks,
        query.maxKnowledgeChars ?? DEFAULT_MAX_KNOWLEDGE_CHARS,
        (chunk) => formatKnowledgeChunkLine(chunk).length,
      );

      const uniqueVersions = Array.from(new Set(versions));
      const contextVersion =
        options.contextVersion ??
        (uniqueVersions.length > 0
          ? uniqueVersions.join("+").slice(0, 64)
          : OWNER_MEMORY_CONTEXT_VERSION);

      return {
        contextVersion,
        strategy: "composite",
        retrievalLatencyMs: Math.max(0, Date.now() - startedAt),
        ownerMemories: ownerSelection.selected,
        userMemories: userSelection.selected,
        retrievedChunks: chunkSelection.selected,
        droppedForBudgetCount:
          upstreamDropped +
          ownerSelection.droppedCount +
          userSelection.droppedCount +
          chunkSelection.droppedCount,
        diagnostics: {
          memoryIds: [
            ...ownerSelection.selected.map((m) => m.id),
            ...userSelection.selected.map((m) => m.id),
          ].filter((id) => MEMORY_ID_RE.test(id)),
          chunkIds: chunkSelection.selected
            .map((c) => c.id)
            .filter((id) => CHUNK_ID_RE.test(id)),
        },
      };
    },
  };
}

export const defaultKnowledgeProvider: KnowledgeContextProvider =
  createStaticOwnerMemoryProvider(OWNER_MEMORY_SEED);
