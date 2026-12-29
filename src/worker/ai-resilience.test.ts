import { describe, expect, it, vi } from "vitest";
import {
  computePresetCacheKey,
  createCircuitBreaker,
  createConcurrencyGate,
  createPresetMemoryCache,
  createSingleflight,
  readPresetEdgeCache,
  writePresetEdgeCache,
} from "./ai-resilience.ts";

describe("ai-resilience", () => {
  it("opens circuit breaker on consecutive 429s or failureThreshold, releases probes safely, and expires stuck probe leases", () => {
    const breaker = createCircuitBreaker({
      failureThreshold: 5,
      rateLimitThreshold: 2,
      cooldownMs: 30_000,
      probeLeaseMs: 10_000,
    });

    expect(breaker.acquire(0)).toEqual({ allowed: true, isProbe: false });
    breaker.recordOutcome("rate_limited", 100);
    expect(breaker.acquire(200)).toEqual({ allowed: true, isProbe: false });
    breaker.recordOutcome("rate_limited", 300);
    expect(breaker.acquire(10_000)).toEqual({ allowed: false });

    // After cooldown, only one half-open probe is admitted.
    expect(breaker.acquire(30_301)).toEqual({ allowed: true, isProbe: true });
    expect(breaker.acquire(30_302)).toEqual({ allowed: false });

    // Explicit releaseProbe frees half-open slot without re-opening.
    breaker.releaseProbe();
    expect(breaker.acquire(30_400)).toEqual({ allowed: true, isProbe: true });
    expect(breaker.acquire(30_401)).toEqual({ allowed: false });

    // Stuck probe lease expires so recovery never permanently deadlocks.
    expect(breaker.acquire(40_401)).toEqual({ allowed: true, isProbe: true });
    breaker.recordOutcome("transient_error", 40_500);
    expect(breaker.acquire(50_000)).toEqual({ allowed: false });

    expect(breaker.acquire(70_501)).toEqual({ allowed: true, isProbe: true });
    breaker.recordOutcome("success", 70_600);
    expect(breaker.acquire(70_601)).toEqual({ allowed: true, isProbe: false });

    // Five consecutive transient errors also trip the breaker.
    for (let i = 0; i < 4; i += 1) {
      breaker.recordOutcome("transient_error", 71_000 + i);
      expect(breaker.acquire(71_000 + i)).toEqual({
        allowed: true,
        isProbe: false,
      });
    }
    breaker.recordOutcome("transient_error", 71_010);
    expect(breaker.acquire(71_011)).toEqual({ allowed: false });
  });

  it("caps concurrent upstream calls and guards release underflow", () => {
    const gate = createConcurrencyGate(2);
    gate.release();
    expect(gate.inFlight()).toBe(0);
    expect(gate.tryAcquire()).toBe(true);
    expect(gate.tryAcquire()).toBe(true);
    expect(gate.tryAcquire()).toBe(false);
    expect(gate.inFlight()).toBe(2);
    gate.release();
    expect(gate.inFlight()).toBe(1);
    expect(gate.tryAcquire()).toBe(true);
  });

  it("coalesces concurrent identical calls, propagates/releases errors, honors maxInFlightKeys, and guards clear() races", async () => {
    const singleflight = createSingleflight(1);
    const factory = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
      return { ok: true };
    });

    const results = await Promise.all([
      singleflight.run("key-1", factory),
      singleflight.run("key-1", factory),
      singleflight.run("key-1", factory),
    ]);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(results.filter((r) => !r.coalesced)).toHaveLength(1);
    expect(results.filter((r) => r.coalesced)).toHaveLength(2);

    // Distinct key when inflight is saturated bypasses map insertion safely.
    const slowA = singleflight.run("a", async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return "a";
    });
    const bypassB = singleflight.run("b", async () => "b");
    expect((await bypassB).coalesced).toBe(false);
    expect((await slowA).value).toBe("a");

    // Rejected promise propagates cleanly and clears slot for retry.
    const failing = vi.fn(async () => {
      throw new Error("boom");
    });
    await expect(singleflight.run("err", failing)).rejects.toThrow("boom");
    const recovered = await singleflight.run("err", async () => "ok");
    expect(recovered).toEqual({ value: "ok", coalesced: false });

    // clear() followed by a new request under the same key must not be evicted by the old promise.
    let resolveOld!: (v: string) => void;
    const oldRun = singleflight.run(
      "race",
      () =>
        new Promise<string>((resolve) => {
          resolveOld = resolve;
        }),
    );
    singleflight.clear();
    let resolveNew!: (v: string) => void;
    const newRun = singleflight.run(
      "race",
      () =>
        new Promise<string>((resolve) => {
          resolveNew = resolve;
        }),
    );
    resolveOld("old");
    await oldRun;
    const joinedNew = singleflight.run("race", async () => "unexpected");
    resolveNew("new");
    expect((await newRun).value).toBe("new");
    expect(await joinedNew).toEqual({ value: "new", coalesced: true });
  });

  it("enforces TTL, NaN TTL rejection, LRU eviction, and validator checks on preset memory cache", () => {
    const cache = createPresetMemoryCache(2);
    const isObj = (v: unknown): v is { readonly n: number } =>
      typeof v === "object" &&
      v !== null &&
      typeof (v as { n?: unknown }).n === "number";

    cache.set("nan", { n: 99 }, Number.NaN, 0);
    expect(cache.get("nan", isObj, 0)).toBeNull();

    cache.set("a", { n: 1 }, 60, 0);
    cache.set("b", { n: 2 }, 60, 0);
    expect(cache.get("a", isObj, 10)).toEqual({ n: 1 });
    cache.set("c", { n: 3 }, 60, 10);
    expect(cache.get("b", isObj, 20)).toBeNull();
    expect(cache.get("a", isObj, 20)).toEqual({ n: 1 });
    expect(cache.get("c", isObj, 61_000)).toBeNull();
    expect(cache.get("a", isObj, 61_000)).toBeNull();

    cache.set("bad", { wrong: true }, 60, 0);
    expect(cache.get("bad", isObj, 10)).toBeNull();
  });

  it("produces deterministic SHA-256 cache keys and validates edge cache reads", async () => {
    const k1 = await computePresetCacheKey({
      roleId: "whyly-tutor",
      contextVersion: "mem-v2",
      model: "gemini-3.5-flash-lite",
      normalizedInput: { grade: "middle_school", subject: "math" },
    });
    const k2 = await computePresetCacheKey({
      roleId: "whyly-tutor",
      contextVersion: "mem-v2",
      model: "gemini-3.5-flash-lite",
      normalizedInput: { grade: "middle_school", subject: "math" },
    });
    const k3 = await computePresetCacheKey({
      roleId: "whyly-tutor",
      contextVersion: "mem-v3",
      model: "gemini-3.5-flash-lite",
      normalizedInput: { grade: "middle_school", subject: "math" },
    });
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);

    const backing = new Map<string, Response>();
    const fakeCache = {
      async match(req: Request) {
        return backing.get(req.url)?.clone();
      },
      async put(req: Request, res: Response) {
        backing.set(req.url, res);
      },
    };
    const isOk = (v: unknown): v is { readonly ok: true } =>
      typeof v === "object" &&
      v !== null &&
      (v as { ok?: unknown }).ok === true;

    await writePresetEdgeCache(k1, { ok: true }, 60, fakeCache);
    expect(await readPresetEdgeCache(k1, isOk, fakeCache)).toEqual({
      ok: true,
    });
    await writePresetEdgeCache(k1, { bad: 1 }, 60, fakeCache);
    expect(await readPresetEdgeCache(k1, isOk, fakeCache)).toBeNull();
  });
});
