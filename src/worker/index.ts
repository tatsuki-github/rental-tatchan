import { type Context, Hono } from "hono";
import {
  type AutomationBlueprint,
  type AutomationEngineerResponse,
  buildAutomationPainPresets,
  buildRuleBasedAutomationBlueprint,
  isAutomationBlueprint,
  validateAutomationEngineerRequest,
} from "../shared/automation-engineer.ts";
import {
  CHUNK_ID_RE,
  type KnowledgeContextBundle,
  type KnowledgeContextProvider,
  MEMORY_ID_RE,
} from "../shared/knowledge-context.ts";
import {
  type LifeCounselorNote,
  type LifeCounselorResponse,
  buildLifeWorryPresets,
  buildRuleBasedLifeCounselorNote,
  isHighDistressContext,
  isLifeCounselorNote,
  validateLifeCounselorRequest,
} from "../shared/life-counselor.ts";
import {
  OWNER_MEMORY_CONTEXT_VERSION,
  deriveAppliedPrinciplesForQuery,
  selectAppliedPrinciples,
} from "../shared/owner-memory.ts";
import {
  type RunningCoachPlan,
  type RunningCoachResponse,
  buildRuleBasedRunningPlan,
  isRunningCoachPlan,
  validateRunningCoachRequest,
} from "../shared/running-coach.ts";
import { buildLevelPresets } from "../shared/shift-chat.ts";
import type {
  CoachGenerationMode,
  ValidationResult,
} from "../shared/shift-common.ts";
import { SHIFT_ROLES, type ShiftRoleId } from "../shared/shifts.ts";
import {
  MAX_TELEMETRY_EVENT_BYTES,
  isOpaqueSessionId,
  validateClientTelemetryEvent,
} from "../shared/telemetry.ts";
import {
  type WhylyTutorPlan,
  type WhylyTutorResponse,
  buildRuleBasedWhylyTutorPlan,
  buildTutorTopicPresets,
  isWhylyTutorPlan,
  validateWhylyTutorRequest,
} from "../shared/whyly-tutor.ts";
import {
  type CacheStatus,
  type DegradedReason,
  computePresetCacheKey,
  createCircuitBreaker,
  createConcurrencyGate,
  createPresetMemoryCache,
  createSingleflight,
  readPresetEdgeCache,
  writePresetEdgeCache,
} from "./ai-resilience.ts";
import { generateAutomationBlueprintWithGemini } from "./automation-engineer-ai.ts";
import {
  type GeminiClientOptions,
  resolveGeminiModelName,
} from "./gemini-client.ts";
import { defaultKnowledgeProvider } from "./knowledge-provider.ts";
import { generateLifeCounselorNoteWithGemini } from "./life-counselor-ai.ts";
import { generateRunningPlanWithGemini } from "./running-coach-ai.ts";
import { generateWhylyTutorPlanWithGemini } from "./whyly-tutor-ai.ts";

export interface RateLimitBinding {
  readonly limit: (options: {
    readonly key: string;
  }) => Promise<{ readonly success: boolean }>;
}

export interface WorkerEnv {
  readonly ENVIRONMENT?: string;
  readonly GEMINI_API_KEY?: string;
  readonly GEMINI_MODEL?: string;
  readonly SHIFT_RATE_LIMITER?: RateLimitBinding;
  readonly EVENT_RATE_LIMITER?: RateLimitBinding;
  readonly GLOBAL_AI_RATE_LIMITER?: RateLimitBinding;
  readonly GLOBAL_EVENT_RATE_LIMITER?: RateLimitBinding;
}

const RATE_LIMIT_MAX_REQUESTS = 10;
const EVENT_RATE_LIMIT_MAX_REQUESTS = 60;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_RATE_LIMIT_BUCKETS = 1000;
const MAX_REQUEST_BODY_BYTES = 16 * 1024;
const MAX_CONCURRENT_GEMINI_CALLS = 8;
const STANDARD_PRESET_CACHE_TTL_SECONDS = 3600;
const LIFE_PRESET_CACHE_TTL_SECONDS = 1800;

function createSlidingRateLimiter(maxRequests: number) {
  const store = new Map<string, number[]>();

  const pruneExpired = (windowStart: number): void => {
    for (const [key, timestamps] of store.entries()) {
      const active = timestamps.filter((timestamp) => timestamp > windowStart);
      if (active.length === 0) {
        store.delete(key);
      } else if (active.length !== timestamps.length) {
        store.set(key, active);
      }
    }
  };

  return {
    check(clientKey: string, nowMs: number): boolean {
      const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
      const existing = store.get(clientKey) ?? [];
      const recent = existing.filter((timestamp) => timestamp > windowStart);

      if (recent.length >= maxRequests) {
        store.delete(clientKey);
        store.set(clientKey, recent);
        return false;
      }

      if (!store.has(clientKey) && store.size >= MAX_RATE_LIMIT_BUCKETS) {
        pruneExpired(windowStart);
        if (store.size >= MAX_RATE_LIMIT_BUCKETS) {
          const oldestKey = store.keys().next().value;
          if (oldestKey !== undefined) {
            store.delete(oldestKey);
          }
        }
      }

      recent.push(nowMs);
      store.delete(clientKey);
      store.set(clientKey, recent);
      return true;
    },
    clear(): void {
      store.clear();
    },
  };
}

const shiftRateLimiter = createSlidingRateLimiter(RATE_LIMIT_MAX_REQUESTS);
const eventRateLimiter = createSlidingRateLimiter(
  EVENT_RATE_LIMIT_MAX_REQUESTS,
);
const aiCircuitBreaker = createCircuitBreaker({
  failureThreshold: 5,
  rateLimitThreshold: 2,
  cooldownMs: 30_000,
});
const aiConcurrencyGate = createConcurrencyGate(MAX_CONCURRENT_GEMINI_CALLS);
const presetSingleflight = createSingleflight(256);
const presetMemoryCache = createPresetMemoryCache(128);

export function resetResilienceState(): void {
  aiCircuitBreaker.reset();
  presetSingleflight.clear();
  presetMemoryCache.clear();
}

export function resetRateLimitStore(): void {
  shiftRateLimiter.clear();
  eventRateLimiter.clear();
  resetResilienceState();
}

const CONTEXT_VERSION_RE = /^[a-z0-9.+_-]{1,64}$/i;

function applyApiSecurityHeaders(c: Context<{ Bindings: WorkerEnv }>): void {
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  c.header(
    "Content-Security-Policy",
    "default-src 'none'; frame-ancestors 'none'",
  );
  c.header("Cross-Origin-Resource-Policy", "same-origin");
  c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if (!c.res.headers.has("Cache-Control")) {
    c.header("Cache-Control", "no-store");
  }
}

function tryWaitUntil(
  c: Context<{ Bindings: WorkerEnv }>,
  promise: Promise<unknown>,
): void {
  try {
    c.executionCtx.waitUntil(promise);
  } catch {
    void promise.catch(() => undefined);
  }
}

async function allowGlobalBudget(
  binding: RateLimitBinding | undefined,
  scope: "global_ai" | "global_event",
): Promise<boolean> {
  if (!binding) {
    return true;
  }
  try {
    const outcome = await binding.limit({ key: "global" });
    return outcome.success;
  } catch (err: unknown) {
    console.warn(
      JSON.stringify({
        event: "rate_limiter_fallback",
        scope,
        errorName: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return true;
  }
}

const IPV4_MAPPED_RE = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/;

function normalizeRateLimitKey(rawIp: string): string {
  const ip = rawIp.trim().toLowerCase();
  if (!ip.includes(":")) {
    return ip;
  }
  const withoutZone = ip.split("%")[0] ?? ip;
  const mappedMatch = IPV4_MAPPED_RE.exec(withoutZone);
  if (mappedMatch?.[1]) {
    return mappedMatch[1];
  }
  if (withoutZone === "::1") {
    return "::1";
  }
  // Group global IPv6 addresses by /64 prefix to prevent interface-ID rotation bypasses.
  const halves = withoutZone.split("::");
  if (halves.length > 2) {
    return withoutZone;
  }
  const left = (halves[0] ?? "").split(":").filter(Boolean);
  const right =
    halves.length === 2 ? (halves[1] ?? "").split(":").filter(Boolean) : [];
  const missing = 8 - left.length - right.length;
  if (
    missing < 0 ||
    (halves.length === 1 && left.length !== 8) ||
    (halves.length === 2 && missing === 0)
  ) {
    return withoutZone;
  }
  const expanded =
    halves.length === 2
      ? [...left, ...Array<string>(missing).fill("0"), ...right]
      : left;
  const prefix = expanded.slice(0, 4).map((part) => part.padStart(4, "0"));
  if (prefix.every((part) => part === "0000")) {
    return withoutZone;
  }
  return `${prefix.join(":")}::/64`;
}

function getClientKey(c: Context<{ Bindings: WorkerEnv }>): string {
  // Trust only Cloudflare's edge-verified header; never blindly trust client-spoofable x-forwarded-for.
  const cfIp = c.req.header("cf-connecting-ip")?.trim();
  return cfIp ? normalizeRateLimitKey(cfIp) : "local";
}

function validatePostOriginAndContentType(
  c: Context<{ Bindings: WorkerEnv }>,
): Response | null {
  const secFetchSite = c.req.header("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return c.json(
      {
        error: {
          code: "FORBIDDEN",
          message: "外部サイトからのリクエストは許可されていません。",
        },
      },
      403,
    );
  }

  const originHeader = c.req.header("origin")?.trim();
  if (originHeader) {
    let requestOrigin = "";
    let headerOrigin = "";
    try {
      requestOrigin = new URL(c.req.url).origin;
      headerOrigin = new URL(originHeader).origin;
    } catch {
      return c.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "不正な送信元ヘッダです。",
          },
        },
        403,
      );
    }
    if (headerOrigin !== requestOrigin) {
      return c.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "外部サイトからのリクエストは許可されていません。",
          },
        },
        403,
      );
    }
  }

  const mediaType = c.req
    .header("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  if (mediaType !== "application/json") {
    return c.json(
      {
        error: {
          code: "UNSUPPORTED_MEDIA_TYPE",
          message: "Content-Type は application/json を指定してください。",
        },
      },
      415,
    );
  }

  return null;
}

async function checkRateLimit(
  binding: RateLimitBinding | undefined,
  fallback: ReturnType<typeof createSlidingRateLimiter>,
  clientKey: string,
  scope: "shift" | "event",
): Promise<boolean> {
  if (binding) {
    try {
      const outcome = await binding.limit({ key: clientKey });
      return outcome.success;
    } catch (err: unknown) {
      console.warn(
        JSON.stringify({
          event: "rate_limiter_fallback",
          scope,
          errorName: err instanceof Error ? err.name : "UnknownError",
        }),
      );
    }
  }
  return fallback.check(clientKey, Date.now());
}

function getOptionalSessionId(
  c: Context<{ Bindings: WorkerEnv }>,
): string | undefined {
  const raw = c.req.header("x-session-id")?.trim();
  return isOpaqueSessionId(raw) ? raw : undefined;
}

function logShiftRejected(roleId: ShiftRoleId, reason: string): void {
  console.info(
    JSON.stringify({
      event: "shift_generation_rejected",
      roleId,
      reason,
    }),
  );
}

interface ShiftHandlerConfig<TReq, TResult, TRes> {
  readonly roleId: ShiftRoleId;
  readonly validate: (raw: unknown) => ValidationResult<TReq>;
  readonly isValidResult: (value: unknown) => value is TResult;
  readonly generateWithAi: (
    input: TReq,
    options: GeminiClientOptions,
  ) => Promise<TResult | null>;
  readonly buildFallback: (input: TReq) => TResult;
  readonly buildResponse: (
    result: TResult,
    mode: CoachGenerationMode,
    generatedAt: string,
  ) => TRes;
  readonly isHighDistress?: (input: TReq) => boolean;
  readonly extractQueryTerms: (input: TReq) => readonly string[];
  readonly getCacheSpec?: (input: TReq) => {
    readonly normalizedInput: Readonly<Record<string, string | number>>;
    readonly ttlSeconds: number;
  } | null;
  readonly knowledgeProvider?: KnowledgeContextProvider;
}

const CONTENT_LENGTH_RE = /^\d+$/;

type ReadBodyResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: "payload_too_large" | "read_error" };

async function readRequestTextWithLimit(
  c: Context<{ Bindings: WorkerEnv }>,
  maxBytes: number,
): Promise<ReadBodyResult> {
  const contentLengthHeader = c.req.header("content-length")?.trim();
  if (contentLengthHeader !== undefined && contentLengthHeader.length > 0) {
    if (CONTENT_LENGTH_RE.test(contentLengthHeader)) {
      const contentLength = Number(contentLengthHeader);
      if (contentLength > maxBytes) {
        return { ok: false, reason: "payload_too_large" };
      }
    }
  }

  const body = c.req.raw.body;
  if (!body) {
    return { ok: true, text: "" };
  }

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        text += decoder.decode();
        return { ok: true, text };
      }
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "payload_too_large" };
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return { ok: false, reason: "read_error" };
  } finally {
    reader.releaseLock();
  }
}

function createShiftHandler<TReq, TResult, TRes>(
  config: ShiftHandlerConfig<TReq, TResult, TRes>,
) {
  return async (c: Context<{ Bindings: WorkerEnv }>) => {
    const preflightRejection = validatePostOriginAndContentType(c);
    if (preflightRejection !== null) {
      logShiftRejected(config.roleId, "forbidden_or_media_type");
      return preflightRejection;
    }

    const contentLengthHeader = c.req.header("content-length")?.trim();
    if (
      contentLengthHeader !== undefined &&
      CONTENT_LENGTH_RE.test(contentLengthHeader) &&
      Number(contentLengthHeader) > MAX_REQUEST_BODY_BYTES
    ) {
      logShiftRejected(config.roleId, "payload_too_large");
      return c.json(
        {
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "リクエストサイズが大きすぎます。",
          },
        },
        413,
      );
    }

    if (
      !(await checkRateLimit(
        c.env?.SHIFT_RATE_LIMITER,
        shiftRateLimiter,
        getClientKey(c),
        "shift",
      ))
    ) {
      logShiftRejected(config.roleId, "rate_limited");
      return c.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message:
              "相談が集中しています。少し時間をおいてからもう一度お試しください。",
          },
        },
        429,
      );
    }

    let rawBody: unknown;
    const bodyResult = await readRequestTextWithLimit(
      c,
      MAX_REQUEST_BODY_BYTES,
    );
    if (!bodyResult.ok) {
      if (bodyResult.reason === "payload_too_large") {
        logShiftRejected(config.roleId, "payload_too_large");
        return c.json(
          {
            error: {
              code: "PAYLOAD_TOO_LARGE",
              message: "リクエストサイズが大きすぎます。",
            },
          },
          413,
        );
      }
      logShiftRejected(config.roleId, "invalid_json");
      return c.json(
        {
          error: {
            code: "INVALID_JSON",
            message: "リクエストJSONの形式が正しくありません。",
          },
        },
        400,
      );
    }

    try {
      rawBody = JSON.parse(bodyResult.text);
    } catch {
      logShiftRejected(config.roleId, "invalid_json");
      return c.json(
        {
          error: {
            code: "INVALID_JSON",
            message: "リクエストJSONの形式が正しくありません。",
          },
        },
        400,
      );
    }

    const validation = config.validate(rawBody);
    if (!validation.ok) {
      logShiftRejected(config.roleId, "validation_error");
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "入力内容を確認してください。",
            details: validation.errors,
          },
        },
        400,
      );
    }

    const startedAt = Date.now();
    const apiKey = c.env?.GEMINI_API_KEY?.trim();
    const resolvedModel = resolveGeminiModelName(c.env?.GEMINI_MODEL);
    const highDistress = config.isHighDistress?.(validation.data);
    const baseQueryTerms = config.extractQueryTerms(validation.data);
    const queryTerms = highDistress
      ? [...baseQueryTerms, "exhausted", "safety"]
      : baseQueryTerms;
    let mode: CoachGenerationMode = "rule_based";
    let aiResult: TResult | null = null;
    let contextBundle: KnowledgeContextBundle | undefined;
    let cacheStatus: CacheStatus = "bypass";
    let degradedReason: DegradedReason | undefined;

    if (apiKey) {
      // Only preset-only requests with empty free-text notes are eligible for shared caching/coalescing.
      const cacheSpec = config.getCacheSpec?.(validation.data) ?? null;
      const cacheKey =
        cacheSpec !== null
          ? await computePresetCacheKey({
              roleId: config.roleId,
              contextVersion: OWNER_MEMORY_CONTEXT_VERSION,
              model: resolvedModel,
              normalizedInput: cacheSpec.normalizedInput,
            })
          : null;

      if (cacheKey !== null && cacheSpec !== null) {
        const memHit = presetMemoryCache.get(
          cacheKey,
          config.isValidResult,
          Date.now(),
        );
        if (memHit !== null) {
          aiResult = memHit;
          mode = "ai";
          cacheStatus = "hit_memory";
        } else {
          const edgeHit = await readPresetEdgeCache(
            cacheKey,
            config.isValidResult,
          );
          if (edgeHit !== null) {
            // Short L1 promotion TTL keeps combined L1+L2 staleness tightly bounded.
            presetMemoryCache.set(
              cacheKey,
              edgeHit,
              Math.min(300, cacheSpec.ttlSeconds),
              Date.now(),
            );
            aiResult = edgeHit;
            mode = "ai";
            cacheStatus = "hit_edge";
          } else {
            cacheStatus = "miss";
          }
        }
      }

      if (aiResult === null) {
        const runUpstream = async (): Promise<{
          readonly result: TResult | null;
          readonly contextBundle?: KnowledgeContextBundle;
          readonly degradedReason?: DegradedReason;
          readonly l1RecheckHit?: boolean;
        }> => {
          // Double-checked locking: another request may have filled L1 while we awaited L2 edge cache.
          if (cacheKey !== null) {
            const recheck = presetMemoryCache.get(
              cacheKey,
              config.isValidResult,
              Date.now(),
            );
            if (recheck !== null) {
              return { result: recheck, l1RecheckHit: true };
            }
          }

          const gate = aiCircuitBreaker.acquire(Date.now());
          if (!gate.allowed) {
            return { result: null, degradedReason: "circuit_open" };
          }

          let outcomeRecorded = false;
          let concurrencyAcquired = false;
          try {
            if (
              !(await allowGlobalBudget(
                c.env?.GLOBAL_AI_RATE_LIMITER,
                "global_ai",
              ))
            ) {
              return { result: null, degradedReason: "ai_budget_exceeded" };
            }
            if (!aiConcurrencyGate.tryAcquire()) {
              return { result: null, degradedReason: "concurrency_limited" };
            }
            concurrencyAcquired = true;

            let localBundle: KnowledgeContextBundle | undefined;
            const provider =
              config.knowledgeProvider ?? defaultKnowledgeProvider;
            try {
              localBundle = await provider.retrieve({
                roleId: config.roleId,
                queryTerms,
              });
            } catch (err: unknown) {
              console.warn(
                JSON.stringify({
                  event: "knowledge_provider_degraded",
                  roleId: config.roleId,
                  errorName: err instanceof Error ? err.name : "UnknownError",
                }),
              );
            }

            let observedOutcome:
              | "success"
              | "rate_limited"
              | "transient_error"
              | null = null;
            const generated = await config.generateWithAi(validation.data, {
              apiKey,
              model: resolvedModel,
              roleId: config.roleId,
              contextBundle: localBundle,
              onUpstreamOutcome: (outcome) => {
                observedOutcome = outcome;
              },
            });

            if (observedOutcome !== null) {
              aiCircuitBreaker.recordOutcome(observedOutcome, Date.now());
              outcomeRecorded = true;
            } else if (generated !== null) {
              aiCircuitBreaker.recordOutcome("success", Date.now());
              outcomeRecorded = true;
            }

            // Never cache responses generated without owner memory context (prevents cache poisoning).
            if (
              generated !== null &&
              localBundle !== undefined &&
              cacheKey !== null &&
              cacheSpec !== null
            ) {
              presetMemoryCache.set(
                cacheKey,
                generated,
                cacheSpec.ttlSeconds,
                Date.now(),
              );
              tryWaitUntil(
                c,
                writePresetEdgeCache(cacheKey, generated, cacheSpec.ttlSeconds),
              );
            }

            return { result: generated, contextBundle: localBundle };
          } finally {
            if (concurrencyAcquired) {
              aiConcurrencyGate.release();
            }
            if (gate.isProbe && !outcomeRecorded) {
              aiCircuitBreaker.releaseProbe();
            }
          }
        };

        if (cacheKey !== null) {
          const coalescedRun = await presetSingleflight.run(
            cacheKey,
            runUpstream,
          );
          aiResult = coalescedRun.value.result;
          contextBundle = coalescedRun.value.contextBundle;
          degradedReason = coalescedRun.value.degradedReason;
          if (coalescedRun.value.l1RecheckHit) {
            cacheStatus = "hit_memory";
          } else if (
            coalescedRun.coalesced &&
            coalescedRun.value.result !== null
          ) {
            cacheStatus = "coalesced";
          }
        } else {
          const directRun = await runUpstream();
          aiResult = directRun.result;
          contextBundle = directRun.contextBundle;
          degradedReason = directRun.degradedReason;
        }

        if (aiResult !== null) {
          mode = "ai";
        }
      }
    }

    const finalResult = aiResult ?? config.buildFallback(validation.data);
    const latencyMs = Math.max(0, Date.now() - startedAt);
    const sessionId = getOptionalSessionId(c);

    console.info(
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: config.roleId,
        mode,
        latencyMs,
        ...(apiKey ? { cacheStatus } : {}),
        ...(degradedReason !== undefined ? { degradedReason } : {}),
        ...(sessionId !== undefined ? { sessionId } : {}),
        ...(highDistress !== undefined ? { highDistress } : {}),
        ...(contextBundle !== undefined
          ? {
              ...(typeof contextBundle.contextVersion === "string" &&
              CONTEXT_VERSION_RE.test(contextBundle.contextVersion)
                ? { contextVersion: contextBundle.contextVersion }
                : {}),
              contextApplied: mode === "ai",
              retrievalStrategy: contextBundle.strategy,
              retrievalLatencyMs: contextBundle.retrievalLatencyMs,
              memoryIds: contextBundle.diagnostics.memoryIds.filter((id) =>
                MEMORY_ID_RE.test(id),
              ),
              chunkIds: contextBundle.diagnostics.chunkIds.filter((id) =>
                CHUNK_ID_RE.test(id),
              ),
              droppedForBudgetCount: contextBundle.droppedForBudgetCount,
            }
          : {}),
      }),
    );

    const appliedPrinciples =
      contextBundle !== undefined
        ? selectAppliedPrinciples(contextBundle.ownerMemories, queryTerms, 2, {
            roleId: config.roleId,
          })
        : deriveAppliedPrinciplesForQuery(config.roleId, queryTerms, 2);

    return c.json(
      {
        ...config.buildResponse(finalResult, mode, new Date().toISOString()),
        ...(appliedPrinciples.length > 0 ? { appliedPrinciples } : {}),
      },
      200,
    );
  };
}

const app = new Hono<{ Bindings: WorkerEnv }>();

app.use("/api/*", async (c, next) => {
  await next();
  applyApiSecurityHeaders(c);
});

app.get("/api/health", (c) => {
  return c.json({
    status: "ok" as const,
    service: "rental-tatchan" as const,
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/shifts", (c) => {
  c.header("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
  return c.json({
    shifts: SHIFT_ROLES,
  });
});

app.post("/api/events", async (c) => {
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  const contentLengthHeader = c.req.header("content-length")?.trim();
  if (
    contentLengthHeader !== undefined &&
    CONTENT_LENGTH_RE.test(contentLengthHeader) &&
    Number(contentLengthHeader) > MAX_TELEMETRY_EVENT_BYTES
  ) {
    return c.json(
      {
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "イベントサイズが大きすぎます。",
        },
      },
      413,
    );
  }

  if (
    !(await checkRateLimit(
      c.env?.EVENT_RATE_LIMITER,
      eventRateLimiter,
      getClientKey(c),
      "event",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "送信回数が上限に達しました。",
        },
      },
      429,
    );
  }

  if (
    !(await allowGlobalBudget(c.env?.GLOBAL_EVENT_RATE_LIMITER, "global_event"))
  ) {
    return c.json({ ok: true as const, dropped: true as const }, 202);
  }

  const bodyResult = await readRequestTextWithLimit(
    c,
    MAX_TELEMETRY_EVENT_BYTES,
  );
  if (!bodyResult.ok) {
    if (bodyResult.reason === "payload_too_large") {
      return c.json(
        {
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "イベントサイズが大きすぎます。",
          },
        },
        413,
      );
    }
    return c.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "JSON形式が正しくありません。",
        },
      },
      400,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(bodyResult.text);
  } catch {
    return c.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "JSON形式が正しくありません。",
        },
      },
      400,
    );
  }

  const validation = validateClientTelemetryEvent(rawBody);
  if (!validation.ok) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "イベント内容を確認してください。",
          details: validation.errors,
        },
      },
      400,
    );
  }

  console.info(
    JSON.stringify({
      event: "client_telemetry",
      payload: validation.data,
    }),
  );

  return c.json({ ok: true as const }, 202);
});

app.post(
  "/api/shifts/running-coach",
  createShiftHandler({
    roleId: "running-coach",
    validate: validateRunningCoachRequest,
    isValidResult: isRunningCoachPlan,
    generateWithAi: generateRunningPlanWithGemini,
    buildFallback: buildRuleBasedRunningPlan,
    buildResponse: (
      plan: RunningCoachPlan,
      mode,
      generatedAt,
    ): RunningCoachResponse => ({ plan, mode, generatedAt }),
    extractQueryTerms: (input) => [
      input.runnerCategory,
      input.targetDistance,
      input.fatigueLevel,
      ...(input.fatigueLevel === "high" ? ["fatigue", "injury", "safety"] : []),
    ],
    getCacheSpec: (input) => {
      if (input.note.length > 0) {
        return null;
      }
      const isPreset = buildLevelPresets(
        input.runnerCategory,
        input.targetDistance,
      ).some((preset) => preset.value === input.currentLevel);
      if (!isPreset) {
        return null;
      }
      return {
        ttlSeconds: STANDARD_PRESET_CACHE_TTL_SECONDS,
        normalizedInput: {
          runnerCategory: input.runnerCategory,
          targetDistance: input.targetDistance,
          currentLevel: input.currentLevel,
          weeklySessions: input.weeklySessions,
          fatigueLevel: input.fatigueLevel,
        },
      };
    },
  }),
);

app.post(
  "/api/shifts/whyly-tutor",
  createShiftHandler({
    roleId: "whyly-tutor",
    validate: validateWhylyTutorRequest,
    isValidResult: isWhylyTutorPlan,
    generateWithAi: generateWhylyTutorPlanWithGemini,
    buildFallback: buildRuleBasedWhylyTutorPlan,
    buildResponse: (
      plan: WhylyTutorPlan,
      mode,
      generatedAt,
    ): WhylyTutorResponse => ({ plan, mode, generatedAt }),
    extractQueryTerms: (input) => [
      input.grade,
      input.subject,
      input.stuckPattern,
      input.explanationStyle,
    ],
    getCacheSpec: (input) => {
      if (input.note.length > 0) {
        return null;
      }
      const isPreset = buildTutorTopicPresets(input.grade, input.subject).some(
        (preset) => preset.value === input.topic,
      );
      if (!isPreset) {
        return null;
      }
      return {
        ttlSeconds: STANDARD_PRESET_CACHE_TTL_SECONDS,
        normalizedInput: {
          grade: input.grade,
          subject: input.subject,
          topic: input.topic,
          stuckPattern: input.stuckPattern,
          explanationStyle: input.explanationStyle,
        },
      };
    },
  }),
);

app.post(
  "/api/shifts/automation-engineer",
  createShiftHandler({
    roleId: "automation-engineer",
    validate: validateAutomationEngineerRequest,
    isValidResult: isAutomationBlueprint,
    generateWithAi: generateAutomationBlueprintWithGemini,
    buildFallback: buildRuleBasedAutomationBlueprint,
    buildResponse: (
      blueprint: AutomationBlueprint,
      mode,
      generatedAt,
    ): AutomationEngineerResponse => ({ blueprint, mode, generatedAt }),
    extractQueryTerms: (input) => [
      input.domain,
      input.teamScale,
      input.currentTool,
      input.techComfort,
      input.budgetPolicy,
    ],
    getCacheSpec: (input) => {
      if (input.note.length > 0) {
        return null;
      }
      const isPreset = buildAutomationPainPresets(input.domain).some(
        (preset) => preset.value === input.painPoint,
      );
      if (!isPreset) {
        return null;
      }
      return {
        ttlSeconds: STANDARD_PRESET_CACHE_TTL_SECONDS,
        normalizedInput: {
          domain: input.domain,
          teamScale: input.teamScale,
          currentTool: input.currentTool,
          painPoint: input.painPoint,
          techComfort: input.techComfort,
          budgetPolicy: input.budgetPolicy,
        },
      };
    },
  }),
);

app.post(
  "/api/shifts/life-counselor",
  createShiftHandler({
    roleId: "life-counselor",
    validate: validateLifeCounselorRequest,
    isValidResult: isLifeCounselorNote,
    generateWithAi: generateLifeCounselorNoteWithGemini,
    buildFallback: buildRuleBasedLifeCounselorNote,
    buildResponse: (
      note: LifeCounselorNote,
      mode,
      generatedAt,
    ): LifeCounselorResponse => ({ note, mode, generatedAt }),
    isHighDistress: isHighDistressContext,
    extractQueryTerms: (input) => [
      input.topic,
      input.emotionalLoad,
      input.goal,
      input.tone,
    ],
    getCacheSpec: (input) => {
      if (input.note.length > 0 || isHighDistressContext(input)) {
        return null;
      }
      const isPreset = buildLifeWorryPresets(input.topic).some(
        (preset) => preset.value === input.currentWorry,
      );
      if (!isPreset) {
        return null;
      }
      return {
        ttlSeconds: LIFE_PRESET_CACHE_TTL_SECONDS,
        normalizedInput: {
          topic: input.topic,
          emotionalLoad: input.emotionalLoad,
          currentWorry: input.currentWorry,
          goal: input.goal,
          tone: input.tone,
        },
      };
    },
  }),
);

app.notFound((c) => {
  applyApiSecurityHeaders(c);
  return c.json(
    {
      error: {
        code: "NOT_FOUND",
        message: "Requested API endpoint was not found.",
      },
    },
    404,
  );
});

app.onError((err, c) => {
  applyApiSecurityHeaders(c);
  console.error(
    JSON.stringify({
      event: "worker_unhandled_error",
      path: c.req.path,
      method: c.req.method,
      errorName: err instanceof Error ? err.name : "UnknownError",
    }),
  );
  return c.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred.",
      },
    },
    500,
  );
});

export type AppType = typeof app;

export default app;
