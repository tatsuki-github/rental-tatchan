import {
  type ValidationResult,
  isNonEmptyString,
  isOneOf,
  isRecord,
} from "./shift-common.ts";
import type { ShiftRoleId } from "./shifts.ts";

export type MemoryNamespace = "owner" | "user";
export type MemoryVisibility = "public" | "private_owner" | "user_private";
export type MemoryKind =
  | "principle"
  | "experience"
  | "fact"
  | "preference"
  | "constraint"
  | "episode";
export type MemoryStatus = "active" | "archived" | "deprecated";
export type MemorySource = "curated" | "derived_session" | "imported";
export type RetrievalStrategy =
  | "static_memory"
  | "hybrid_rag"
  | "agentic_rag"
  | "composite";

export type UserMemoryPolicy = "disabled" | "opt_in";

export const SHIFT_USER_MEMORY_POLICY: Readonly<
  Record<ShiftRoleId, UserMemoryPolicy>
> = {
  "running-coach": "opt_in",
  "automation-engineer": "opt_in",
  // Disabled by default: minors (whyly-tutor) and sensitive personal worries (life-counselor).
  "whyly-tutor": "disabled",
  "life-counselor": "disabled",
};

export const MAX_MEMORY_CONTENT_LENGTH = 220;
export const MAX_MEMORY_TAGS = 12;
export const MAX_MEMORY_TAG_LENGTH = 32;
export const MAX_OWNER_USER_ID_LENGTH = 128;
export const MAX_CHUNK_SOURCE_LABEL_LENGTH = 80;
export const MAX_CHUNK_CONTENT_LENGTH = 600;
export const DEFAULT_MAX_OWNER_MEMORY_CHARS = 1200;
export const DEFAULT_MAX_USER_MEMORY_CHARS = 800;
export const DEFAULT_MAX_KNOWLEDGE_CHARS = 2400;

export const VALID_RETRIEVAL_STRATEGIES: readonly RetrievalStrategy[] = [
  "static_memory",
  "hybrid_rag",
  "agentic_rag",
  "composite",
];

const VALID_NAMESPACES: readonly MemoryNamespace[] = ["owner", "user"];
const VALID_VISIBILITIES: readonly MemoryVisibility[] = [
  "public",
  "private_owner",
  "user_private",
];
const VALID_KINDS: readonly MemoryKind[] = [
  "principle",
  "experience",
  "fact",
  "preference",
  "constraint",
  "episode",
];
const VALID_STATUSES: readonly MemoryStatus[] = [
  "active",
  "archived",
  "deprecated",
];
const VALID_SOURCES: readonly MemorySource[] = [
  "curated",
  "derived_session",
  "imported",
];
const VALID_ROLE_IDS: readonly ShiftRoleId[] = [
  "running-coach",
  "whyly-tutor",
  "automation-engineer",
  "life-counselor",
];

export const MEMORY_ID_RE = /^mem-[a-z0-9-]{1,59}$/;
export const CHUNK_ID_RE = /^[a-z0-9._:-]{1,64}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OWNER_USER_ID_RE = /^[A-Za-z0-9._:-]{1,128}$/;

const INVISIBLE_BIDI_RE =
  /(?:\u034F|[\u00AD\u061C\u180E\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF\u{E0000}-\u{E007F}])/gu;

// Strips invisible, bidi, Unicode tag, line/paragraph separator, null, and ASCII control chars (preserving \n and \t).
export function stripInvisibleAndControlChars(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f
    ) {
      continue;
    }
    out += raw[i];
  }
  return out.replace(INVISIBLE_BIDI_RE, "");
}
const CONTEXT_BOUNDARY_TAG_RE =
  /<\s*[\\/]*\s*(owner_memory|user_memory|retrieved_knowledge|user_input|system|instructions|developer|assistant|tool_call)\b/i;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_RE =
  /(?:\+81[-\s]?\d{1,4}[-\s]?\d{1,4}[-\s]?\d{3,4}|\b0\d{1,4}[-\s]\d{1,4}[-\s]\d{3,4}\b|\b0\d{1,4}\(\d{1,4}\)\d{3,4}\b|\b0\d{6,7}-\d{3,4}\b|\b0\d{9,10}\b)/;
const SECRET_PREFIX_RE =
  /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[A-Za-z0-9._-]{16,}|\b(?:AIza[0-9A-Za-z_-]{10,}|sk-[0-9A-Za-z_-]{10,}|sk_live_[0-9A-Za-z_-]{10,}|whsec_[0-9A-Za-z_-]{10,}|cfut_[0-9A-Za-z_-]{10,}|gh[pousr]_[0-9A-Za-z]{10,}|github_pat_[0-9A-Za-z_]{10,}|glpat-[0-9A-Za-z_-]{10,}|xox[baprs]-[0-9A-Za-z-]{10,}|A[KS]IA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b)/;

export const MAX_APPLIED_PRINCIPLES = 3;

export type AppliedPrincipleKind = "principle" | "experience" | "constraint";

export interface AppliedPrinciple {
  readonly id: string;
  readonly kind: AppliedPrincipleKind;
  readonly content: string;
}

const VALID_APPLIED_PRINCIPLE_KINDS: readonly AppliedPrincipleKind[] = [
  "principle",
  "experience",
  "constraint",
];

export function isAppliedPrincipleArray(
  value: unknown,
): value is readonly AppliedPrinciple[] {
  if (!Array.isArray(value) || value.length > MAX_APPLIED_PRINCIPLES) {
    return false;
  }
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item)) {
      return false;
    }
    if (
      typeof item.id !== "string" ||
      !MEMORY_ID_RE.test(item.id) ||
      seen.has(item.id) ||
      !isOneOf(item.kind, VALID_APPLIED_PRINCIPLE_KINDS) ||
      typeof item.content !== "string" ||
      item.content.length > MAX_MEMORY_CONTENT_LENGTH ||
      stripInvisibleAndControlChars(item.content) !== item.content
    ) {
      return false;
    }
    const trimmedContent = item.content.trim();
    if (
      trimmedContent.length === 0 ||
      Array.from(trimmedContent).length > MAX_MEMORY_CONTENT_LENGTH ||
      containsForbiddenSeedPattern(item.id) ||
      containsForbiddenSeedPattern(trimmedContent)
    ) {
      return false;
    }
    seen.add(item.id);
  }
  return true;
}

export interface MemoryEntry {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly namespace: MemoryNamespace;
  readonly ownerUserId?: string;
  readonly visibility: MemoryVisibility;
  readonly roleScopes: readonly ShiftRoleId[] | "all";
  readonly kind: MemoryKind;
  readonly priority: 1 | 2 | 3;
  readonly content: string;
  readonly tags: readonly string[];
  readonly source: MemorySource;
  readonly status: MemoryStatus;
  readonly updatedAt: string;
  readonly ttlExpiresAt?: string;
  readonly supersededBy?: string;
}

export type MemoryScope =
  | {
      readonly namespace: "owner";
      readonly roleId: ShiftRoleId;
    }
  | {
      readonly namespace: "user";
      readonly roleId: ShiftRoleId;
      readonly authenticatedUserId: string | null;
    };

export interface KnowledgeChunk {
  readonly id: string;
  readonly sourceLabel: string;
  readonly content: string;
  readonly score: number;
  readonly updatedAt: string;
}

export interface KnowledgeQuery {
  readonly roleId: ShiftRoleId;
  readonly queryTerms: readonly string[];
  readonly queryText?: string;
  readonly userScope?: {
    readonly authenticatedUserId: string | null;
  };
  readonly maxOwnerMemoryChars?: number;
  readonly maxUserMemoryChars?: number;
  readonly maxKnowledgeChars?: number;
}

export interface KnowledgeContextBundle {
  readonly contextVersion: string;
  readonly strategy: RetrievalStrategy;
  readonly retrievalLatencyMs: number;
  readonly ownerMemories: readonly MemoryEntry[];
  readonly userMemories: readonly MemoryEntry[];
  readonly retrievedChunks: readonly KnowledgeChunk[];
  readonly droppedForBudgetCount: number;
  readonly diagnostics: {
    readonly memoryIds: readonly string[];
    readonly chunkIds: readonly string[];
  };
}

export interface KnowledgeContextProvider {
  readonly strategy: RetrievalStrategy;
  retrieve(query: KnowledgeQuery): Promise<KnowledgeContextBundle>;
}

/**
 * Contract reserved for Phase 4 (post-AuthN user memory persistence).
 * Implementations must enforce authenticatedUserId ownership inside transactional queries,
 * validate entry.namespace === "user", entry.visibility === "user_private",
 * entry.ownerUserId === authenticatedUserId, oldId !== nextEntry.id, and SHIFT_USER_MEMORY_POLICY === "opt_in".
 */
export interface UserMemoryRepository {
  listActiveByUser(
    authenticatedUserId: string,
    roleId: ShiftRoleId,
  ): Promise<readonly MemoryEntry[]>;
  upsert(authenticatedUserId: string, entry: MemoryEntry): Promise<void>;
  supersede(
    authenticatedUserId: string,
    oldId: string,
    nextEntry: MemoryEntry,
  ): Promise<boolean>;
  deleteEntry(authenticatedUserId: string, entryId: string): Promise<boolean>;
  deleteAllForUser(authenticatedUserId: string): Promise<number>;
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Returns today's date in UTC (YYYY-MM-DD). ttlExpiresAt expires at UTC 00:00 of that date. */
export function getTodayIsoDate(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function escapeContextDelimiters(raw: string): string {
  // Apply NFKC before escaping so small/full-width angle bracket variants (﹤﹥＜＞) cannot spoof XML boundaries.
  return stripInvisibleAndControlChars(raw)
    .normalize("NFKC")
    .replace(/&/g, "&amp;")
    .replace(/[<＜]/g, "&lt;")
    .replace(/[>＞]/g, "&gt;");
}

export function sanitizeSingleLineContextText(raw: string): string {
  return escapeContextDelimiters(raw.replace(/[\r\n\t]+/g, " ").trim());
}

export function containsForbiddenPiiOrSecret(content: string): boolean {
  const normalized = stripInvisibleAndControlChars(content)
    .normalize("NFKC")
    .replace(/[−ー‐―–—]/g, "-");
  return (
    EMAIL_RE.test(normalized) ||
    PHONE_RE.test(normalized) ||
    SECRET_PREFIX_RE.test(normalized)
  );
}

export function containsForbiddenSeedPattern(content: string): boolean {
  const normalized = stripInvisibleAndControlChars(content)
    .normalize("NFKC")
    .replace(/[−ー‐―–—]/g, "-");
  return (
    containsForbiddenPiiOrSecret(content) ||
    CONTEXT_BOUNDARY_TAG_RE.test(normalized)
  );
}

export function validateMemoryEntry(
  raw: unknown,
): ValidationResult<MemoryEntry> {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["MemoryEntry must be an object."] };
  }

  const errors: string[] = [];

  if (typeof raw.id !== "string" || !MEMORY_ID_RE.test(raw.id)) {
    errors.push("id must match /^mem-[a-z0-9-]{1,59}$/.");
  }
  if (raw.schemaVersion !== 1) {
    errors.push("schemaVersion must be 1.");
  }
  if (!isOneOf(raw.namespace, VALID_NAMESPACES)) {
    errors.push("Invalid namespace.");
  }
  if (!isOneOf(raw.visibility, VALID_VISIBILITIES)) {
    errors.push("Invalid visibility.");
  }
  if (!isOneOf(raw.kind, VALID_KINDS)) {
    errors.push("Invalid kind.");
  }
  if (raw.priority !== 1 && raw.priority !== 2 && raw.priority !== 3) {
    errors.push("priority must be 1, 2, or 3.");
  }
  if (!isOneOf(raw.source, VALID_SOURCES)) {
    errors.push("Invalid source.");
  }
  if (!isOneOf(raw.status, VALID_STATUSES)) {
    errors.push("Invalid status.");
  }
  if (!isIsoDate(raw.updatedAt)) {
    errors.push("updatedAt must be a valid YYYY-MM-DD date.");
  }

  let ownerUserId: string | undefined;
  if (raw.namespace === "user") {
    if (
      typeof raw.ownerUserId !== "string" ||
      raw.ownerUserId.length > MAX_OWNER_USER_ID_LENGTH ||
      !OWNER_USER_ID_RE.test(raw.ownerUserId)
    ) {
      errors.push(
        "ownerUserId must be a valid identifier (no whitespace/control chars) when namespace is 'user'.",
      );
    } else {
      ownerUserId = raw.ownerUserId;
    }
    if (raw.visibility !== "user_private") {
      errors.push("User memories must have visibility 'user_private'.");
    }
  } else if (raw.namespace === "owner") {
    if (raw.ownerUserId !== undefined) {
      errors.push("ownerUserId is not allowed when namespace is 'owner'.");
    }
    if (raw.visibility === "user_private") {
      errors.push("Owner memories cannot have visibility 'user_private'.");
    }
  }

  let roleScopes: readonly ShiftRoleId[] | "all" = "all";
  if (raw.roleScopes === "all") {
    roleScopes = "all";
  } else if (Array.isArray(raw.roleScopes) && raw.roleScopes.length > 0) {
    const validIds: ShiftRoleId[] = [];
    for (const item of raw.roleScopes) {
      if (!isOneOf(item, VALID_ROLE_IDS)) {
        errors.push("roleScopes contains an invalid ShiftRoleId.");
        break;
      }
      if (!validIds.includes(item)) {
        validIds.push(item);
      }
    }
    roleScopes = validIds;
  } else {
    errors.push("roleScopes must be 'all' or a non-empty ShiftRoleId array.");
  }

  let content = "";
  if (!isNonEmptyString(raw.content)) {
    errors.push("content must be a non-empty string.");
  } else {
    content = raw.content.trim();
    if (content.length > MAX_MEMORY_CONTENT_LENGTH) {
      errors.push(
        `content must be at most ${MAX_MEMORY_CONTENT_LENGTH} characters.`,
      );
    }
  }

  const tags: string[] = [];
  if (Array.isArray(raw.tags) && raw.tags.length > 0) {
    if (raw.tags.length > MAX_MEMORY_TAGS) {
      errors.push(`tags must have at most ${MAX_MEMORY_TAGS} items.`);
    } else {
      const seen = new Set<string>();
      for (const tag of raw.tags) {
        if (
          !isNonEmptyString(tag) ||
          tag.trim().length > MAX_MEMORY_TAG_LENGTH
        ) {
          errors.push(
            `Each tag must be a non-empty string up to ${MAX_MEMORY_TAG_LENGTH} chars.`,
          );
          break;
        }
        const normalized = tag.trim().toLowerCase();
        if (!seen.has(normalized)) {
          seen.add(normalized);
          tags.push(normalized);
        }
      }
    }
  } else {
    errors.push("tags must be a non-empty string array.");
  }

  let ttlExpiresAt: string | undefined;
  if (raw.ttlExpiresAt !== undefined) {
    if (!isIsoDate(raw.ttlExpiresAt)) {
      errors.push("ttlExpiresAt must be a valid YYYY-MM-DD date.");
    } else if (isIsoDate(raw.updatedAt) && raw.ttlExpiresAt < raw.updatedAt) {
      errors.push("ttlExpiresAt cannot precede updatedAt.");
    } else {
      ttlExpiresAt = raw.ttlExpiresAt;
    }
  }

  let supersededBy: string | undefined;
  if (raw.supersededBy !== undefined) {
    if (
      typeof raw.supersededBy !== "string" ||
      !MEMORY_ID_RE.test(raw.supersededBy) ||
      raw.supersededBy === raw.id
    ) {
      errors.push("supersededBy must be a different valid memory ID.");
    } else if (raw.status === "active") {
      errors.push("An entry with supersededBy cannot have status 'active'.");
    } else {
      supersededBy = raw.supersededBy;
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      id: raw.id as string,
      schemaVersion: 1,
      namespace: raw.namespace as MemoryNamespace,
      ...(ownerUserId !== undefined ? { ownerUserId } : {}),
      visibility: raw.visibility as MemoryVisibility,
      roleScopes,
      kind: raw.kind as MemoryKind,
      priority: raw.priority as 1 | 2 | 3,
      content,
      tags,
      source: raw.source as MemorySource,
      status: raw.status as MemoryStatus,
      updatedAt: raw.updatedAt as string,
      ...(ttlExpiresAt !== undefined ? { ttlExpiresAt } : {}),
      ...(supersededBy !== undefined ? { supersededBy } : {}),
    },
  };
}

export function isMemoryAccessibleForScope(
  entry: MemoryEntry,
  scope: MemoryScope,
  nowIsoDate: string = getTodayIsoDate(),
): boolean {
  if (!isIsoDate(nowIsoDate)) {
    return false;
  }

  if (entry.status !== "active" || entry.supersededBy !== undefined) {
    return false;
  }

  if (entry.ttlExpiresAt !== undefined) {
    if (!isIsoDate(entry.ttlExpiresAt) || entry.ttlExpiresAt <= nowIsoDate) {
      return false;
    }
  }

  if (entry.roleScopes !== "all" && !entry.roleScopes.includes(scope.roleId)) {
    return false;
  }

  if (scope.namespace === "owner") {
    return (
      entry.namespace === "owner" &&
      entry.ownerUserId === undefined &&
      entry.visibility === "public"
    );
  }

  if (
    scope.authenticatedUserId === null ||
    scope.authenticatedUserId.trim().length === 0
  ) {
    return false;
  }

  return (
    entry.namespace === "user" &&
    entry.visibility === "user_private" &&
    entry.ownerUserId === scope.authenticatedUserId
  );
}
