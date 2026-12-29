import type { ShiftRoleId } from "../shared/shifts.ts";

export type UpstreamOutcome = "success" | "rate_limited" | "transient_error";

export type CacheStatus =
  | "hit_memory"
  | "hit_edge"
  | "coalesced"
  | "miss"
  | "bypass";

export type DegradedReason =
  | "ai_budget_exceeded"
  | "circuit_open"
  | "concurrency_limited";

export interface CircuitBreakerOptions {
  readonly failureThreshold?: number;
  readonly rateLimitThreshold?: number;
  readonly cooldownMs?: number;
  readonly probeLeaseMs?: number;
}

export type CircuitAcquireResult =
  | { readonly allowed: true; readonly isProbe: boolean }
  | { readonly allowed: false };

export interface CircuitBreaker {
  acquire(nowMs: number): CircuitAcquireResult;
  releaseProbe(): void;
  recordOutcome(outcome: UpstreamOutcome, nowMs: number): void;
  reset(): void;
}

export function createCircuitBreaker(
  options: CircuitBreakerOptions = {},
): CircuitBreaker {
  const failureThreshold = Math.max(1, options.failureThreshold ?? 5);
  const rateLimitThreshold = Math.max(1, options.rateLimitThreshold ?? 2);
  const cooldownMs = Math.max(1_000, options.cooldownMs ?? 30_000);
  const probeLeaseMs = Math.max(1_000, options.probeLeaseMs ?? 30_000);

  let state: "closed" | "open" | "half_open" = "closed";
  let consecutiveFailures = 0;
  let consecutiveRateLimits = 0;
  let openedAtMs = 0;
  let probeInFlight = false;
  let probeStartedAtMs = 0;

  const open = (nowMs: number): void => {
    state = "open";
    openedAtMs = nowMs;
    probeInFlight = false;
    probeStartedAtMs = 0;
  };

  return {
    acquire(nowMs: number): CircuitAcquireResult {
      if (state === "closed") {
        return { allowed: true, isProbe: false };
      }
      if (state === "open") {
        if (nowMs - openedAtMs < cooldownMs) {
          return { allowed: false };
        }
        state = "half_open";
        probeInFlight = true;
        probeStartedAtMs = nowMs;
        return { allowed: true, isProbe: true };
      }
      // Allow exactly one probe while half-open, with a lease timeout to prevent permanent stalls.
      if (probeInFlight && nowMs - probeStartedAtMs < probeLeaseMs) {
        return { allowed: false };
      }
      probeInFlight = true;
      probeStartedAtMs = nowMs;
      return { allowed: true, isProbe: true };
    },
    releaseProbe(): void {
      if (state === "half_open") {
        probeInFlight = false;
        probeStartedAtMs = 0;
      }
    },
    recordOutcome(outcome: UpstreamOutcome, nowMs: number): void {
      if (outcome === "success") {
        state = "closed";
        consecutiveFailures = 0;
        consecutiveRateLimits = 0;
        openedAtMs = 0;
        probeInFlight = false;
        probeStartedAtMs = 0;
        return;
      }

      if (state === "half_open") {
        open(nowMs);
        return;
      }

      if (outcome === "rate_limited") {
        consecutiveRateLimits += 1;
        consecutiveFailures += 1;
      } else {
        consecutiveFailures += 1;
      }

      if (
        consecutiveRateLimits >= rateLimitThreshold ||
        consecutiveFailures >= failureThreshold
      ) {
        open(nowMs);
      }
    },
    reset(): void {
      state = "closed";
      consecutiveFailures = 0;
      consecutiveRateLimits = 0;
      openedAtMs = 0;
      probeInFlight = false;
      probeStartedAtMs = 0;
    },
  };
}

export interface ConcurrencyGate {
  tryAcquire(): boolean;
  release(): void;
  inFlight(): number;
}

export function createConcurrencyGate(maxConcurrent: number): ConcurrencyGate {
  const limit = Math.max(1, maxConcurrent);
  let active = 0;

  return {
    tryAcquire(): boolean {
      if (active >= limit) {
        return false;
      }
      active += 1;
      return true;
    },
    release(): void {
      if (active > 0) {
        active -= 1;
      }
    },
    inFlight(): number {
      return active;
    },
  };
}

export interface SingleflightResult<T> {
  readonly value: T;
  readonly coalesced: boolean;
}

export interface Singleflight {
  run<T>(
    key: string,
    factory: () => Promise<T>,
  ): Promise<SingleflightResult<T>>;
  clear(): void;
}

export function createSingleflight(maxInFlightKeys = 256): Singleflight {
  const inflight = new Map<string, Promise<unknown>>();

  return {
    async run<T>(
      key: string,
      factory: () => Promise<T>,
    ): Promise<SingleflightResult<T>> {
      const existing = inflight.get(key) as Promise<T> | undefined;
      if (existing) {
        return { value: await existing, coalesced: true };
      }

      // Guard isolate memory if an attacker churns distinct keys concurrently.
      if (inflight.size >= maxInFlightKeys) {
        return { value: await factory(), coalesced: false };
      }

      const promise = factory();
      inflight.set(key, promise);
      try {
        return { value: await promise, coalesced: false };
      } finally {
        if (inflight.get(key) === promise) {
          inflight.delete(key);
        }
      }
    },
    clear(): void {
      inflight.clear();
    },
  };
}

interface CacheEntry {
  readonly value: unknown;
  readonly expiresAtMs: number;
}

export interface PresetMemoryCache {
  get<T>(
    key: string,
    validate: (value: unknown) => value is T,
    nowMs: number,
  ): T | null;
  set(key: string, value: unknown, ttlSeconds: number, nowMs: number): void;
  clear(): void;
}

export function createPresetMemoryCache(maxEntries = 128): PresetMemoryCache {
  const store = new Map<string, CacheEntry>();

  return {
    get<T>(
      key: string,
      validate: (value: unknown) => value is T,
      nowMs: number,
    ): T | null {
      const entry = store.get(key);
      if (!entry) {
        return null;
      }
      if (entry.expiresAtMs <= nowMs) {
        store.delete(key);
        return null;
      }
      if (!validate(entry.value)) {
        store.delete(key);
        return null;
      }
      // Refresh LRU recency.
      store.delete(key);
      store.set(key, entry);
      return entry.value;
    },
    set(key: string, value: unknown, ttlSeconds: number, nowMs: number): void {
      if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
        return;
      }
      if (!store.has(key) && store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) {
          store.delete(oldestKey);
        }
      }
      store.delete(key);
      store.set(key, {
        value,
        expiresAtMs: nowMs + ttlSeconds * 1000,
      });
    },
    clear(): void {
      store.clear();
    },
  };
}

export async function computePresetCacheKey(params: {
  readonly roleId: ShiftRoleId;
  readonly contextVersion: string;
  readonly model: string;
  readonly normalizedInput: Readonly<Record<string, string | number>>;
}): Promise<string> {
  const canonical = JSON.stringify({
    v: 1,
    roleId: params.roleId,
    contextVersion: params.contextVersion,
    model: params.model,
    input: params.normalizedInput,
  });
  const encoded = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  const hex = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `https://cache.internal/rental-tatchan/v1/${params.roleId}/${hex}`;
}

export interface EdgeCacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

function getDefaultEdgeCache(): EdgeCacheLike | null {
  const globalCaches = (globalThis as { caches?: { default?: EdgeCacheLike } })
    .caches;
  return globalCaches?.default ?? null;
}

export async function readPresetEdgeCache<T>(
  cacheKeyUrl: string,
  validate: (value: unknown) => value is T,
  edgeCache: EdgeCacheLike | null = getDefaultEdgeCache(),
): Promise<T | null> {
  if (!edgeCache) {
    return null;
  }
  try {
    const matched = await edgeCache.match(new Request(cacheKeyUrl));
    if (!matched) {
      return null;
    }
    const parsed: unknown = await matched.json();
    return validate(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writePresetEdgeCache(
  cacheKeyUrl: string,
  value: unknown,
  ttlSeconds: number,
  edgeCache: EdgeCacheLike | null = getDefaultEdgeCache(),
): Promise<void> {
  if (!edgeCache || !Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
    return;
  }
  try {
    const response = new Response(JSON.stringify(value), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": `public, max-age=${ttlSeconds}`,
      },
    });
    await edgeCache.put(new Request(cacheKeyUrl), response);
  } catch {
    // Cache writes are best-effort and must never fail user requests.
  }
}
