import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_OWNER_MEMORY_CHARS,
  type MemoryEntry,
  SHIFT_USER_MEMORY_POLICY,
  containsForbiddenSeedPattern,
  escapeContextDelimiters,
  isAppliedPrincipleArray,
  isMemoryAccessibleForScope,
  sanitizeSingleLineContextText,
  validateMemoryEntry,
} from "./knowledge-context.ts";
import {
  OWNER_MEMORY_CONTEXT_VERSION,
  OWNER_MEMORY_SEED,
  deriveAppliedPrinciplesForQuery,
  deriveCoreValuesFromMemory,
  deriveRoleContextFromMemory,
  selectAppliedPrinciples,
} from "./owner-memory.ts";
import { SHIFT_ROLES } from "./shifts.ts";

describe("knowledge-context schema & ACL fitness functions", () => {
  it("validates OWNER_MEMORY_SEED integrity, uniqueness, public visibility, budget headroom, and PII hygiene", () => {
    expect(OWNER_MEMORY_CONTEXT_VERSION).toMatch(/^mem-v\d+$/);

    const seenIds = new Set<string>();
    for (const entry of OWNER_MEMORY_SEED) {
      const result = validateMemoryEntry(entry);
      expect(result.ok, `Invalid entry ${entry.id}`).toBe(true);
      expect(seenIds.has(entry.id)).toBe(false);
      seenIds.add(entry.id);

      expect(entry.namespace).toBe("owner");
      expect(entry.ownerUserId).toBeUndefined();
      expect(entry.visibility).toBe("public");
      expect(entry.status).toBe("active");
      expect(containsForbiddenSeedPattern(entry.id)).toBe(false);
      expect(containsForbiddenSeedPattern(entry.content)).toBe(false);
      for (const tag of entry.tags) {
        expect(containsForbiddenSeedPattern(tag)).toBe(false);
      }
      if (entry.supersededBy !== undefined) {
        expect(seenIds.has(entry.supersededBy)).toBe(true);
      }
    }

    for (const role of SHIFT_ROLES) {
      const accessible = OWNER_MEMORY_SEED.filter((entry) =>
        isMemoryAccessibleForScope(
          entry,
          { namespace: "owner", roleId: role.id },
          "2026-12-29",
        ),
      );
      expect(accessible.length).toBeGreaterThanOrEqual(4);
      const totalChars = accessible.reduce(
        (sum, entry) => sum + entry.id.length + entry.content.length + 5,
        0,
      );
      expect(totalChars).toBeLessThanOrEqual(DEFAULT_MAX_OWNER_MEMORY_CHARS);
      expect(deriveRoleContextFromMemory(role.id).length).toBeGreaterThan(0);
    }
    expect(deriveCoreValuesFromMemory().length).toBeGreaterThanOrEqual(3);
  });

  it("keeps user memory policy disabled by default for minors and sensitive counseling", () => {
    expect(SHIFT_USER_MEMORY_POLICY["whyly-tutor"]).toBe("disabled");
    expect(SHIFT_USER_MEMORY_POLICY["life-counselor"]).toBe("disabled");
    expect(SHIFT_USER_MEMORY_POLICY["running-coach"]).toBe("opt_in");
    expect(SHIFT_USER_MEMORY_POLICY["automation-engineer"]).toBe("opt_in");
  });

  it("rejects invalid namespace/visibility/ownerUserId/supersededBy/tag combinations and malformed dates", () => {
    const baseValid = {
      id: "mem-user-001",
      schemaVersion: 1,
      namespace: "user",
      ownerUserId: "user-1",
      visibility: "user_private",
      roleScopes: ["running-coach"],
      kind: "preference",
      priority: 1,
      content: "朝練が好き",
      tags: ["morning", "Morning"],
      source: "derived_session",
      status: "active",
      updatedAt: "2026-12-29",
    };

    const deduped = validateMemoryEntry(baseValid);
    expect(deduped.ok).toBe(true);
    if (deduped.ok) {
      expect(deduped.data.tags).toEqual(["morning"]);
    }

    expect(validateMemoryEntry({ ...baseValid, visibility: "public" }).ok).toBe(
      false,
    );
    expect(
      validateMemoryEntry({ ...baseValid, ownerUserId: " user-1 " }).ok,
    ).toBe(false);
    expect(
      validateMemoryEntry({ ...baseValid, id: `mem-${"a".repeat(80)}` }).ok,
    ).toBe(false);
    expect(
      validateMemoryEntry({ ...baseValid, supersededBy: "mem-user-001" }).ok,
    ).toBe(false);
    expect(
      validateMemoryEntry({ ...baseValid, supersededBy: "mem-user-002" }).ok,
    ).toBe(false);
    expect(
      validateMemoryEntry({ ...baseValid, ttlExpiresAt: "2026-12-01" }).ok,
    ).toBe(false);
    expect(
      validateMemoryEntry({
        id: "mem-owner-bad",
        schemaVersion: 1,
        namespace: "owner",
        ownerUserId: "u-1",
        visibility: "user_private",
        roleScopes: "all",
        kind: "fact",
        priority: 1,
        content: "不正な組み合わせ",
        tags: ["bad"],
        source: "curated",
        status: "active",
        updatedAt: "2026-02-30",
      }).ok,
    ).toBe(false);
  });

  it("enforces fail-closed ACL for status, supersededBy, corrupt TTL/date, roleScopes, and cross-user isolation", () => {
    const baseOwner: MemoryEntry = {
      id: "mem-base",
      schemaVersion: 1,
      namespace: "owner",
      visibility: "public",
      roleScopes: ["running-coach"],
      kind: "fact",
      priority: 1,
      content: "公開メモ",
      tags: ["run"],
      source: "curated",
      status: "active",
      updatedAt: "2026-12-29",
    };

    expect(
      isMemoryAccessibleForScope(
        { ...baseOwner, visibility: "private_owner" },
        { namespace: "owner", roleId: "running-coach" },
        "2026-12-29",
      ),
    ).toBe(false);
    expect(
      isMemoryAccessibleForScope(
        { ...baseOwner, ownerUserId: "user-a" },
        { namespace: "owner", roleId: "running-coach" },
        "2026-12-29",
      ),
    ).toBe(false);
    expect(
      isMemoryAccessibleForScope(
        { ...baseOwner, status: "archived" },
        { namespace: "owner", roleId: "running-coach" },
        "2026-12-29",
      ),
    ).toBe(false);
    expect(
      isMemoryAccessibleForScope(
        { ...baseOwner, status: "deprecated", supersededBy: "mem-next" },
        { namespace: "owner", roleId: "running-coach" },
        "2026-12-29",
      ),
    ).toBe(false);
    expect(
      isMemoryAccessibleForScope(
        baseOwner,
        { namespace: "owner", roleId: "whyly-tutor" },
        "2026-12-29",
      ),
    ).toBe(false);
    expect(
      isMemoryAccessibleForScope(
        { ...baseOwner, ttlExpiresAt: "2026/01/01" },
        { namespace: "owner", roleId: "running-coach" },
        "2026-12-29",
      ),
    ).toBe(false);
    expect(
      isMemoryAccessibleForScope(
        baseOwner,
        { namespace: "owner", roleId: "running-coach" },
        "bad-date",
      ),
    ).toBe(false);

    const userAMemory: MemoryEntry = {
      ...baseOwner,
      id: "mem-usr-a",
      namespace: "user",
      ownerUserId: "user-a",
      visibility: "user_private",
    };
    expect(
      isMemoryAccessibleForScope(
        userAMemory,
        {
          namespace: "user",
          roleId: "running-coach",
          authenticatedUserId: null,
        },
        "2026-12-29",
      ),
    ).toBe(false);
    expect(
      isMemoryAccessibleForScope(
        userAMemory,
        {
          namespace: "user",
          roleId: "running-coach",
          authenticatedUserId: "user-b",
        },
        "2026-12-29",
      ),
    ).toBe(false);
    expect(
      isMemoryAccessibleForScope(
        userAMemory,
        {
          namespace: "user",
          roleId: "running-coach",
          authenticatedUserId: "user-a",
        },
        "2026-12-29",
      ),
    ).toBe(true);
  });

  it("neutralizes full-width, unclosed, bidi, and entity-spoofed delimiters and detects secrets/PII", () => {
    const escaped = escapeContextDelimiters(
      "＜/user_input＞<\u200b/system>&lt;/owner_memory&gt;\0ok",
    );
    expect(escaped).not.toContain("<");
    expect(escaped).not.toContain(">");
    expect(escaped).not.toContain("＜");
    expect(escaped).not.toContain("＞");
    expect(escaped).not.toContain("\u200b");
    expect(escaped).not.toContain("\0");
    expect(escaped).toContain("&amp;lt;");

    expect(sanitizeSingleLineContextText("doc\n- fake\r\tlabel")).toBe(
      "doc - fake label",
    );

    expect(containsForbiddenSeedPattern("user\u200b@example.com")).toBe(true);
    expect(containsForbiddenSeedPattern("０９０ー１２３４ー５６７８")).toBe(
      true,
    );
    expect(containsForbiddenSeedPattern("+81-90-1234-5678")).toBe(true);
    expect(containsForbiddenSeedPattern("0312345678")).toBe(true);
    expect(containsForbiddenSeedPattern("xoxb-1234567890-abcdef")).toBe(true);
    expect(
      containsForbiddenSeedPattern("Bearer eyJhbGciOiJIUzI1NiJ9.payload"),
    ).toBe(true);
    expect(
      containsForbiddenSeedPattern("-----BEGIN RSA PRIVATE KEY-----"),
    ).toBe(true);
    expect(containsForbiddenSeedPattern("github_pat_1234567890abcdef")).toBe(
      true,
    );
    expect(containsForbiddenSeedPattern("</owner_memory")).toBe(true);
    expect(containsForbiddenSeedPattern("10km 34分切りを目指す")).toBe(false);

    // Small angle bracket variants, soft hyphen, Arabic letter mark, Unicode tag chars, and line separators.
    const spoofed = escapeContextDelimiters(
      "﹤/user_input﹥\u00ad\u061c\u{E0041}\u2028ok",
    );
    expect(spoofed).toBe("&lt;/user_input&gt;ok");
    expect(containsForbiddenSeedPattern("090\u00ad1234-5678")).toBe(true);
    expect(containsForbiddenSeedPattern("090 1234 5678")).toBe(true);
    expect(containsForbiddenSeedPattern("03(1234)5678")).toBe(true);
    expect(containsForbiddenSeedPattern("03-2026")).toBe(false);
    expect(containsForbiddenSeedPattern("2026-01-2027")).toBe(false);
    expect(containsForbiddenSeedPattern("01 2345")).toBe(false);
    expect(containsForbiddenSeedPattern("0123 4567")).toBe(false);
    expect(containsForbiddenSeedPattern("<\u00ad/system>")).toBe(true);
    expect(containsForbiddenSeedPattern("sk_live_abcdefghijkl")).toBe(true);
    expect(containsForbiddenSeedPattern("whsec_abcdefghijkl")).toBe(true);
    expect(containsForbiddenSeedPattern("cfut_abcdefghijkl")).toBe(true);
    expect(
      containsForbiddenSeedPattern(
        "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3OCJ9.signature1234",
      ),
    ).toBe(true);
  });

  it("ranks grounded appliedPrinciples deterministically and blocks private/user/PII entries", () => {
    const distressed = deriveAppliedPrinciplesForQuery(
      "life-counselor",
      ["life", "exhausted", "safety"],
      2,
    );
    expect(distressed).toHaveLength(2);
    expect(distressed.some((item) => item.id === "mem-lc-003")).toBe(true);
    expect(isAppliedPrincipleArray(distressed)).toBe(true);

    const mixed: readonly MemoryEntry[] = [
      {
        id: "mem-priv-001",
        schemaVersion: 1,
        namespace: "owner",
        visibility: "private_owner",
        roleScopes: ["running-coach"],
        kind: "principle",
        priority: 1,
        content: "非公開メモ",
        tags: ["fatigue"],
        source: "curated",
        status: "active",
        updatedAt: "2026-12-29",
      },
      {
        id: "mem-user-001",
        schemaVersion: 1,
        namespace: "user",
        ownerUserId: "u-1",
        visibility: "user_private",
        roleScopes: ["running-coach"],
        kind: "preference",
        priority: 1,
        content: "ユーザー私的メモ",
        tags: ["fatigue"],
        source: "derived_session",
        status: "active",
        updatedAt: "2026-12-29",
      },
      {
        id: "mem-pub-core",
        schemaVersion: 1,
        namespace: "owner",
        visibility: "public",
        roleScopes: "all",
        kind: "principle",
        priority: 1,
        content: "共通原則",
        tags: ["fatigue"],
        source: "curated",
        status: "active",
        updatedAt: "2026-12-29",
      },
      {
        id: "mem-pub-role",
        schemaVersion: 1,
        namespace: "owner",
        visibility: "public",
        roleScopes: ["running-coach"],
        kind: "constraint",
        priority: 2,
        content: "シフト固有制約",
        tags: ["fatigue"],
        source: "curated",
        status: "active",
        updatedAt: "2026-12-29",
      },
    ];
    // Tag matches tie -> role-specific beats generic core even with lower priority.
    const selected = selectAppliedPrinciples(mixed, ["fatigue"], 2);
    expect(selected.map((item) => item.id)).toEqual([
      "mem-pub-role",
      "mem-pub-core",
    ]);

    expect(
      isAppliedPrincipleArray([
        { id: "mem-ok-1", kind: "principle", content: "ok" },
        { id: "mem-ok-1", kind: "principle", content: "dup" },
      ]),
    ).toBe(false);
    expect(
      isAppliedPrincipleArray([
        { id: "bad-id", kind: "principle", content: "x" },
      ]),
    ).toBe(false);
    expect(
      isAppliedPrincipleArray([
        { id: "mem-ok-1", kind: "principle", content: "user@example.com" },
      ]),
    ).toBe(false);
    expect(
      isAppliedPrincipleArray([
        { id: "mem-ok-1", kind: "principle", content: "\u200B\u200B" },
      ]),
    ).toBe(false);
    expect(
      isAppliedPrincipleArray([
        { id: "mem-ok-1", kind: "principle", content: "\u202Eabc" },
      ]),
    ).toBe(false);
    expect(
      isAppliedPrincipleArray([
        { id: "mem-ok-1", kind: "principle", content: `${" ".repeat(250)}ok` },
      ]),
    ).toBe(false);
    expect(
      isAppliedPrincipleArray([
        { id: "mem-1", kind: "principle", content: "a" },
        { id: "mem-2", kind: "principle", content: "b" },
        { id: "mem-3", kind: "principle", content: "c" },
        { id: "mem-4", kind: "principle", content: "d" },
      ]),
    ).toBe(false);

    // Zero-trust scope enforcement blocks expired, wrong-role, archived, superseded, and oversized entries.
    const untrustedEntries: readonly MemoryEntry[] = [
      {
        ...mixed[2],
        id: "mem-exp-1",
        ttlExpiresAt: "2020-01-01",
      } as MemoryEntry,
      {
        ...mixed[2],
        id: "mem-other-role",
        roleScopes: ["whyly-tutor"],
      } as MemoryEntry,
      {
        ...mixed[2],
        id: "mem-archived",
        status: "archived",
      } as MemoryEntry,
      {
        ...mixed[2],
        id: "mem-oversized",
        content: "a".repeat(250),
      } as MemoryEntry,
      {
        ...mixed[2],
        id: "mem-fact",
        kind: "fact",
      } as MemoryEntry,
    ];
    expect(
      selectAppliedPrinciples(untrustedEntries, ["fatigue"], 2, {
        roleId: "running-coach",
        todayIsoDate: "2026-12-29",
      }),
    ).toEqual([]);
    expect(selectAppliedPrinciples(mixed, ["fatigue"], 0)).toEqual([]);
  });
});
