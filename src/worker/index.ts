import { type Context, Hono } from "hono";
import { resolveAutomationCategoryIdFromParam } from "../shared/automation-categories.ts";
import {
  type AutomationBlueprint,
  type AutomationEngineerResponse,
  buildAutomationPainPresets,
  buildRuleBasedAutomationBlueprint,
  isAutomationBlueprint,
  validateAutomationEngineerRequest,
} from "../shared/automation-engineer.ts";
import {
  type AiUsageSummary,
  DEFAULT_SUBSCRIPTION_SUMMARY,
  type PlanTier,
  type SubscriptionSummaryDto,
  getDailyAiLimitForPlan,
  isBillingCheckoutFlagEnabled,
} from "../shared/billing.ts";
import {
  MAX_DIRECT_REQUEST_BYTES,
  shouldFlagDirectRequestDistress,
  validateDirectRequest,
} from "../shared/direct-request.ts";
import {
  generateTicketCode,
  isDirectChatFlagEnabled,
  normalizeTicketCode,
  validateDirectTicketDraft,
  validateDirectTicketReply,
} from "../shared/direct-ticket.ts";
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
import {
  getCategoryOgpMeta,
  getShiftOgpMeta,
  resolveShiftRoleIdFromParam,
} from "../shared/shift-ogp.ts";
import { SHIFT_ROLES, type ShiftRoleId } from "../shared/shifts.ts";
import {
  buildNoInfoBotAnswer,
  buildRuleBasedBotAnswer,
  validateBotChatRequest,
} from "../shared/tatchan-bot.ts";
import {
  MAX_TELEMETRY_EVENT_BYTES,
  isOpaqueSessionId,
  validateClientTelemetryEvent,
} from "../shared/telemetry.ts";
import {
  isTippingFlagEnabled,
  isValidStripeSessionId,
  validateTipCheckoutRequest,
} from "../shared/tipping.ts";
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
  type D1DatabaseLike,
  attachDeviceTokenToGuest,
  claimDirectRequest,
  cleanupExpiredOperationalRows,
  consumeDailyUsage,
  createGuestWithTokenHash,
  deletePendingDirectRequest,
  findGuestIdBySyncCodeHash,
  findGuestIdByTokenHash,
  findTipEventBySessionId,
  getDailyUsageCount,
  getGuestPlanTier,
  getStoredSubscriptionSummary,
  getUtcDateKey,
  getUtcNextDayIso,
  hasBillingCustomerOrSubscription,
  releaseDailyUsage,
  saveGuestSyncCodeHash,
  touchGuestLastActive,
  updateDirectRequestStatus,
} from "./billing-repository.ts";
import {
  BillingError,
  createD1BillingStore,
  createStripeGateway,
  handleStripeWebhookEvent,
  startCheckoutSession,
  startDirectTicketCheckoutSession,
  startPassCheckoutSession,
  startPortalSession,
  startTipCheckoutSession,
} from "./billing-service.ts";
import {
  type SendEmailBindingLike,
  createCloudflareContactMailer,
} from "./contact-mailer.ts";
import {
  attachStripeSessionToTicket,
  cleanupExpiredDirectTickets,
  createPendingDirectTicket,
  findTicketByCodeHash,
  listTicketsForAdmin,
  listTicketsForGuest,
  saveAdminReplyToTicket,
} from "./direct-ticket-repository.ts";
import {
  type GeminiClientOptions,
  resolveGeminiModelName,
} from "./gemini-client.ts";
import {
  GUEST_COOKIE_NAME,
  buildGuestCookieHeader,
  generateGuestToken,
  generateSyncCode,
  hashGuestToken,
  hashIdempotencyKey,
  hashRateLimitIdentifier,
  hashSyncCode,
  hashTicketCode,
  isValidSessionSecret,
  normalizeSyncCode,
  parseCookieHeader,
  signGuestToken,
  timingSafeEqualStrings,
  verifySignedGuestToken,
} from "./guest-auth.ts";
import { createHybridRagKnowledgeProvider } from "./hybrid-rag-provider.ts";
import {
  createCompositeKnowledgeProvider,
  defaultKnowledgeProvider,
} from "./knowledge-provider.ts";
import { generateLifeCounselorNoteWithGemini } from "./life-counselor-ai.ts";
import { createOpsAlertSender } from "./ops-alerts.ts";
import { generateRunningPlanWithGemini } from "./running-coach-ai.ts";
import {
  createStripeClient,
  verifyStripeWebhookEvent,
} from "./stripe-client.ts";
import { generateBotAnswerWithGemini } from "./tatchan-bot-ai.ts";
import { retrieveTatchanBotContext } from "./tatchan-bot-retrieval.ts";
import { generateWhylyTutorPlanWithGemini } from "./whyly-tutor-ai.ts";

export interface RateLimitBinding {
  readonly limit: (options: {
    readonly key: string;
  }) => Promise<{ readonly success: boolean }>;
}

export interface WorkerEnv {
  readonly ASSETS?: { fetch(request: Request): Promise<Response> };
  readonly ENVIRONMENT?: string;
  readonly GEMINI_API_KEY?: string;
  readonly GEMINI_MODEL?: string;
  readonly SHIFT_RATE_LIMITER?: RateLimitBinding;
  readonly EVENT_RATE_LIMITER?: RateLimitBinding;
  readonly GLOBAL_AI_RATE_LIMITER?: RateLimitBinding;
  readonly GLOBAL_EVENT_RATE_LIMITER?: RateLimitBinding;
  readonly CONTACT_RATE_LIMITER?: RateLimitBinding;
  readonly GLOBAL_CONTACT_RATE_LIMITER?: RateLimitBinding;
  readonly SYNC_RATE_LIMITER?: RateLimitBinding;
  readonly TIP_RATE_LIMITER?: RateLimitBinding;
  readonly DB?: D1DatabaseLike;
  readonly CONTACT_EMAIL?: SendEmailBindingLike;
  readonly SESSION_SECRET?: string;
  readonly STRIPE_SECRET_KEY?: string;
  readonly STRIPE_WEBHOOK_SECRET?: string;
  readonly STRIPE_PRICE_ID?: string;
  readonly BILLING_CHECKOUT_ENABLED?: string;
  readonly TIPPING_ENABLED?: string;
  readonly DIRECT_CHAT_ENABLED?: string;
  readonly ADMIN_SECRET?: string;
  readonly APP_ORIGIN?: string;
  readonly CONTACT_FROM_ADDRESS?: string;
  readonly CONTACT_TO_ADDRESS?: string;
}

const RATE_LIMIT_MAX_REQUESTS = 10;
const EVENT_RATE_LIMIT_MAX_REQUESTS = 60;
const CONTACT_RATE_LIMIT_MAX_REQUESTS = 3;
const CONTACT_DAILY_MAX_REQUESTS = 3;
const SYNC_RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_RATE_LIMIT_BUCKETS = 1000;
const MAX_REQUEST_BODY_BYTES = 16 * 1024;
const MAX_BILLING_BODY_BYTES = 2 * 1024;
const MAX_DIRECT_TICKET_BODY_BYTES = 8 * 1024;
const MIN_ADMIN_SECRET_LENGTH = 32;
const MAX_STRIPE_WEBHOOK_BYTES = 256 * 1024;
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
const contactRateLimiter = createSlidingRateLimiter(
  CONTACT_RATE_LIMIT_MAX_REQUESTS,
);
const syncRateLimiter = createSlidingRateLimiter(SYNC_RATE_LIMIT_MAX_REQUESTS);
const tipRateLimiter = createSlidingRateLimiter(SYNC_RATE_LIMIT_MAX_REQUESTS);
const directTicketRateLimiter = createSlidingRateLimiter(
  SYNC_RATE_LIMIT_MAX_REQUESTS,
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
  contactRateLimiter.clear();
  syncRateLimiter.clear();
  tipRateLimiter.clear();
  directTicketRateLimiter.clear();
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
  scope: "global_ai" | "global_event" | "global_contact",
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
  scope: "shift" | "event" | "contact" | "sync" | "tip" | "direct",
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

function resolveAllowedAppOrigin(
  env: WorkerEnv | undefined,
  requestUrl: string,
): string {
  const configured = env?.APP_ORIGIN?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  try {
    const parsed = new URL(requestUrl);
    if (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") {
      return parsed.origin;
    }
  } catch {
    // Fallback to production canonical origin.
  }
  return "https://tatchan.app";
}

function isStripeSecretsReady(env: WorkerEnv | undefined): boolean {
  return Boolean(
    env?.DB &&
      isValidSessionSecret(env?.SESSION_SECRET) &&
      env?.STRIPE_SECRET_KEY?.trim() &&
      env?.STRIPE_WEBHOOK_SECRET?.trim() &&
      env?.STRIPE_PRICE_ID?.trim(),
  );
}

function isHttpsRequest(requestUrl: string): boolean {
  try {
    return new URL(requestUrl).protocol === "https:";
  } catch {
    return false;
  }
}

async function resolveGuestIdReadOnly(
  c: Context<{ Bindings: WorkerEnv }>,
): Promise<string | null> {
  const db = c.env?.DB;
  const secret = c.env?.SESSION_SECRET;
  if (!db || !isValidSessionSecret(secret)) {
    return null;
  }
  const signed = parseCookieHeader(
    c.req.header("cookie") ?? null,
    GUEST_COOKIE_NAME,
  );
  const token = await verifySignedGuestToken(signed, secret);
  if (!token) {
    return null;
  }
  return findGuestIdByTokenHash(db, await hashGuestToken(token));
}

async function resolveOrCreateGuestSession(
  c: Context<{ Bindings: WorkerEnv }>,
): Promise<{ readonly guestId: string; readonly setCookieHeader?: string }> {
  const db = c.env?.DB;
  const secret = c.env?.SESSION_SECRET;
  if (!db || !isValidSessionSecret(secret)) {
    throw new Error("GUEST_SESSION_NOT_CONFIGURED");
  }
  const existingId = await resolveGuestIdReadOnly(c);
  if (existingId) {
    await touchGuestLastActive(db, existingId).catch(() => undefined);
    return { guestId: existingId };
  }
  const token = generateGuestToken();
  const tokenHash = await hashGuestToken(token);
  const guestId = crypto.randomUUID();
  await createGuestWithTokenHash(db, guestId, tokenHash);
  const signed = await signGuestToken(token, secret);
  return {
    guestId,
    setCookieHeader: buildGuestCookieHeader(signed, isHttpsRequest(c.req.url)),
  };
}

function buildAiUsageBucketKey(
  dateKey: string,
  planTier: PlanTier,
  guestId: string | null,
  ipHash: string,
): string {
  // Enforce IP-scoped quota for free tier so rotating anonymous guest cookies cannot bypass 3/day cap.
  return `ai:${dateKey}:${planTier === "plus" && guestId ? `g:${guestId}` : `ip:${ipHash}`}`;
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
  readonly extractFreeTextQuery?: (input: TReq) => string;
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
    let quotaExceeded = false;
    let aiUsage: AiUsageSummary | undefined;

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

      let reservedQuotaBucketKey: string | null = null;
      if (aiResult === null && c.env?.DB) {
        try {
          const guestId = await resolveGuestIdReadOnly(c);
          const planTier = guestId
            ? await getGuestPlanTier(c.env.DB, guestId)
            : "free";
          const dailyLimit = getDailyAiLimitForPlan(planTier);
          const ipHash = await hashRateLimitIdentifier(getClientKey(c));
          const bucketKey = buildAiUsageBucketKey(
            getUtcDateKey(),
            planTier,
            guestId,
            ipHash,
          );
          const usage = await consumeDailyUsage(
            c.env.DB,
            bucketKey,
            dailyLimit,
            getUtcNextDayIso(),
          );
          if (!usage.allowed) {
            quotaExceeded = true;
          } else {
            reservedQuotaBucketKey = bucketKey;
          }
          aiUsage = {
            used: usage.count,
            limit: dailyLimit,
            planTier,
          };
        } catch (err: unknown) {
          console.warn(
            JSON.stringify({
              event: "usage_quota_degraded",
              roleId: config.roleId,
              errorName: err instanceof Error ? err.name : "UnknownError",
            }),
          );
        }
      }

      if (aiResult === null && !quotaExceeded) {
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
            const freeTextQuery =
              cacheKey === null
                ? (config.extractFreeTextQuery?.(validation.data).trim() ?? "")
                : "";
            const provider =
              config.knowledgeProvider ??
              (c.env?.DB && freeTextQuery.length > 0
                ? createCompositeKnowledgeProvider([
                    defaultKnowledgeProvider,
                    createHybridRagKnowledgeProvider({ db: c.env.DB }),
                  ])
                : defaultKnowledgeProvider);
            try {
              localBundle = await provider.retrieve({
                roleId: config.roleId,
                queryTerms,
                ...(freeTextQuery.length > 0
                  ? { queryText: freeTextQuery }
                  : {}),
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
        // Refund the reserved AI credit if upstream failed, shed load, or served a cached/coalesced result.
        if (
          reservedQuotaBucketKey !== null &&
          c.env?.DB &&
          (aiResult === null ||
            cacheStatus === "hit_memory" ||
            cacheStatus === "coalesced")
        ) {
          let released = true;
          await releaseDailyUsage(c.env.DB, reservedQuotaBucketKey).catch(
            () => {
              released = false;
            },
          );
          if (released && aiUsage !== undefined) {
            aiUsage = {
              ...aiUsage,
              used: Math.max(0, aiUsage.used - 1),
            };
          }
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
        ...(quotaExceeded ? { quotaExceeded: true } : {}),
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
        ...(quotaExceeded ? { quotaExceeded: true } : {}),
        ...(aiUsage !== undefined ? { aiUsage } : {}),
      },
      200,
    );
  };
}

const app = new Hono<{ Bindings: WorkerEnv }>();

app.use("*", async (c, next) => {
  try {
    const parsed = new URL(c.req.url);
    if (
      parsed.hostname === "rental.tatchan.app" &&
      parsed.pathname !== "/api/stripe/webhook"
    ) {
      parsed.hostname = "tatchan.app";
      parsed.protocol = "https:";
      return c.redirect(parsed.toString(), 301);
    }
  } catch {
    // Ignore malformed URL safely.
  }
  await next();
});

app.use("/api/*", async (c, next) => {
  await next();
  applyApiSecurityHeaders(c);
});

interface HtmlElementLike {
  setInnerContent(content: string): void;
  setAttribute(name: string, value: string): void;
}

interface HtmlRewriterLike {
  on(
    selector: string,
    handler: { readonly element: (el: HtmlElementLike) => void },
  ): HtmlRewriterLike;
  transform(response: Response): Response;
}

function getHtmlRewriterConstructor(): (new () => HtmlRewriterLike) | null {
  const candidate = (
    globalThis as { readonly HTMLRewriter?: new () => HtmlRewriterLike }
  ).HTMLRewriter;
  return typeof candidate === "function" ? candidate : null;
}

declare const __RENTAL_TATCHAN_VITE_DEV__: boolean | undefined;

function isViteDevServer(): boolean {
  // Fail-closed: only true when Vite injects `true` during `command === "serve"`.
  return (
    typeof __RENTAL_TATCHAN_VITE_DEV__ === "boolean" &&
    __RENTAL_TATCHAN_VITE_DEV__
  );
}

export function applyDocumentSecurityHeaders(
  headers: Headers,
  isViteDev: boolean = isViteDevServer(),
): void {
  if (!isViteDev) {
    // Production / built preview / wrangler dev must match public/_headers strictly.
    headers.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src-elem 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests",
    );
    headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set("Cache-Control", "no-cache");
}

function withDocumentSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  applyDocumentSecurityHeaders(headers);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

app.get("/", async (c) => {
  const assets = c.env?.ASSETS;
  if (!assets) {
    return c.notFound();
  }
  const categoryId = resolveAutomationCategoryIdFromParam(
    c.req.query("category"),
  );
  const roleId = categoryId
    ? null
    : resolveShiftRoleIdFromParam(c.req.query("role"));
  const hasDynamicOgp = categoryId !== null || roleId !== null;
  const fetchReq = (() => {
    if (!hasDynamicOgp) {
      return c.req.raw;
    }
    const headers = new Headers(c.req.raw.headers);
    headers.delete("if-none-match");
    headers.delete("if-modified-since");
    return new Request(c.req.raw.url, {
      method: c.req.raw.method,
      headers,
    });
  })();
  const assetResponse = await assets.fetch(fetchReq);
  const contentType = assetResponse.headers.get("content-type") ?? "";
  const RewriterCtor = getHtmlRewriterConstructor();
  if (!hasDynamicOgp || !RewriterCtor || !contentType.includes("text/html")) {
    return withDocumentSecurityHeaders(assetResponse);
  }

  const appOrigin = resolveAllowedAppOrigin(c.env, c.req.url);
  const ogp = categoryId
    ? getCategoryOgpMeta(categoryId, appOrigin)
    : getShiftOgpMeta(roleId as ShiftRoleId, appOrigin);
  const transformed = new RewriterCtor()
    .on("title", {
      element(el: HtmlElementLike) {
        el.setInnerContent(ogp.title);
      },
    })
    .on('link[rel="canonical"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("href", ogp.url);
      },
    })
    .on('meta[name="description"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.description);
      },
    })
    .on('meta[property="og:title"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.title);
      },
    })
    .on('meta[property="og:description"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.description);
      },
    })
    .on('meta[property="og:url"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.url);
      },
    })
    .on('meta[property="og:image"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.imageUrl);
      },
    })
    .on('meta[property="og:image:alt"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.imageAlt);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.title);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.description);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el: HtmlElementLike) {
        el.setAttribute("content", ogp.imageUrl);
      },
    })
    .transform(assetResponse);

  const headers = new Headers(transformed.headers);
  // Avoid validator/length collisions across / and the 4 /?role= variants.
  headers.delete("etag");
  headers.delete("last-modified");
  headers.delete("content-length");
  applyDocumentSecurityHeaders(headers);
  return new Response(transformed.body, {
    status: transformed.status,
    statusText: transformed.statusText,
    headers,
  });
});

app.get("/api/health", (c) => {
  return c.json({
    status: "ok" as const,
    service: "tatchan-bot" as const,
    timestamp: new Date().toISOString(),
  });
});

const MAX_BOT_CHAT_BODY_BYTES = 8 * 1024;

app.post("/api/chat", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  const clientKey = getClientKey(c);
  if (
    !(await checkRateLimit(
      c.env?.SHIFT_RATE_LIMITER,
      shiftRateLimiter,
      clientKey,
      "shift",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "質問が集中しています。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(c, MAX_BOT_CHAT_BODY_BYTES);
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code:
            bodyResult.reason === "payload_too_large"
              ? "PAYLOAD_TOO_LARGE"
              : "INVALID_JSON",
          message: "リクエストの形式が正しくありません。",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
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

  const validated = validateBotChatRequest(rawBody);
  if (!validated.ok) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: validated.errors[0] ?? "質問内容を確認してください。",
          details: validated.errors,
        },
      },
      400,
    );
  }

  const { question, history } = validated.data;
  const generatedAt = new Date().toISOString();
  const retrieval = await retrieveTatchanBotContext({
    question,
    history,
    db: c.env?.DB,
  });

  // Zero retrieved sources => honest "unknown" response without spending AI quota or risking hallucination.
  if (retrieval.sources.length === 0) {
    const noInfo = buildNoInfoBotAnswer(question);
    return c.json(
      {
        ...noInfo,
        mode: "rule_based" as const,
        sources: [],
        generatedAt,
      },
      200,
    );
  }

  const apiKey = c.env?.GEMINI_API_KEY?.trim();
  const db = c.env?.DB;
  let aiUsage: AiUsageSummary | undefined;
  let quotaExceeded = false;
  let consumedBucketKey: string | null = null;
  let aiPayload: Awaited<
    ReturnType<typeof generateBotAnswerWithGemini>
  > | null = null;

  if (apiKey) {
    const cbGate = aiCircuitBreaker.acquire(Date.now());
    try {
      if (cbGate.allowed) {
        const globalOk = await allowGlobalBudget(
          c.env?.GLOBAL_AI_RATE_LIMITER,
          "global_ai",
        );
        if (globalOk && db) {
          const guestId = await resolveGuestIdReadOnly(c);
          const planTier: PlanTier = guestId
            ? await getGuestPlanTier(db, guestId).catch(() => "free" as const)
            : "free";
          const limit = getDailyAiLimitForPlan(planTier);
          const ipHash = await hashRateLimitIdentifier(clientKey);
          const bucketKey = buildAiUsageBucketKey(
            getUtcDateKey(),
            planTier,
            guestId,
            ipHash,
          );
          const consumed = await consumeDailyUsage(
            db,
            bucketKey,
            limit,
            getUtcNextDayIso(),
          ).catch(() => ({ allowed: true, count: 0 }));

          if (consumed.allowed) {
            consumedBucketKey = bucketKey;
            aiUsage = {
              planTier,
              used: consumed.count,
              limit,
            };
          } else {
            quotaExceeded = true;
            aiUsage = {
              planTier,
              used: consumed.count,
              limit,
            };
          }
        }

        if (globalOk && !quotaExceeded && aiConcurrencyGate.tryAcquire()) {
          try {
            aiPayload = await generateBotAnswerWithGemini({
              question,
              history,
              contextBundle: retrieval.contextBundle,
              options: {
                apiKey,
                model: resolveGeminiModelName(c.env?.GEMINI_MODEL),
                onUpstreamOutcome: (outcome) => {
                  aiCircuitBreaker.recordOutcome(outcome, Date.now());
                },
              },
            });
          } finally {
            aiConcurrencyGate.release();
          }
        }
      }
    } finally {
      if (cbGate.allowed && cbGate.isProbe) {
        aiCircuitBreaker.releaseProbe();
      }
    }
  }

  if (aiPayload) {
    // Always attach server-verified retrieval sources, never model-generated IDs.
    return c.json(
      {
        ...aiPayload,
        mode: "ai" as const,
        sources: aiPayload.confidence === "none" ? [] : retrieval.sources,
        ...(aiUsage ? { aiUsage } : {}),
        generatedAt,
      },
      200,
    );
  }

  if (consumedBucketKey && db) {
    await releaseDailyUsage(db, consumedBucketKey).catch(() => undefined);
    if (aiUsage) {
      aiUsage = {
        ...aiUsage,
        used: Math.max(0, aiUsage.used - 1),
      };
    }
  }

  const fallback = buildRuleBasedBotAnswer(question, retrieval.sources, {
    topScore: retrieval.topScore,
  });
  return c.json(
    {
      ...fallback,
      mode: "rule_based" as const,
      sources: fallback.confidence === "none" ? [] : retrieval.sources,
      ...(quotaExceeded ? { quotaExceeded: true } : {}),
      ...(aiUsage ? { aiUsage } : {}),
      generatedAt,
    },
    200,
  );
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
    extractFreeTextQuery: (input) => `${input.note} ${input.currentLevel}`,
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
    extractFreeTextQuery: (input) => `${input.note} ${input.topic}`,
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
    extractFreeTextQuery: (input) => `${input.note} ${input.painPoint}`,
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
    extractFreeTextQuery: (input) => `${input.note} ${input.currentWorry}`,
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

app.post("/api/contact", async (c) => {
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  if (
    !(await checkRateLimit(
      c.env?.CONTACT_RATE_LIMITER,
      contactRateLimiter,
      getClientKey(c),
      "contact",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message:
            "送信が集中しています。しばらく時間をおいてからもう一度お試しください。",
        },
      },
      429,
    );
  }

  if (
    !(await allowGlobalBudget(
      c.env?.GLOBAL_CONTACT_RATE_LIMITER,
      "global_contact",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message:
            "現在お問い合わせが集中しています。時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(
    c,
    MAX_DIRECT_REQUEST_BYTES,
  );
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code:
            bodyResult.reason === "payload_too_large"
              ? "PAYLOAD_TOO_LARGE"
              : "INVALID_JSON",
          message:
            bodyResult.reason === "payload_too_large"
              ? "送信内容が大きすぎます。"
              : "JSON形式が正しくありません。",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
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

  const validation = validateDirectRequest(rawBody);
  if (!validation.ok) {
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

  const input = validation.data;
  if (input.website.length > 0) {
    // Honeypot filled by bot: return neutral 202 without sending email or storing state.
    return c.json({ accepted: true as const, referenceId: "ignored" }, 202);
  }

  const emailBinding = c.env?.CONTACT_EMAIL;
  const fromAddress = c.env?.CONTACT_FROM_ADDRESS?.trim();
  const toAddress = c.env?.CONTACT_TO_ADDRESS?.trim();
  if (!emailBinding || !fromAddress || !toAddress) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message:
            "メール送信窓口は現在準備中です。お問い合わせページの専用メールアドレスより直接ご連絡ください。",
        },
      },
      503,
    );
  }

  const db = c.env?.DB;
  const highDistress = shouldFlagDirectRequestDistress(input);
  const referenceId = `REQ-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  if (db) {
    const ipHash = await hashRateLimitIdentifier(getClientKey(c));
    const idempotencyKeyHash = await hashIdempotencyKey(input.idempotencyKey);
    const guestId = await resolveGuestIdReadOnly(c).catch(() => null);

    try {
      const claim = await claimDirectRequest(db, {
        id: referenceId,
        idempotencyKeyHash,
        guestId,
        roleId: input.roleId,
        requestKind: input.kind,
      });
      if (!claim.claimed) {
        if (claim.existingStatus === "failed") {
          return c.json(
            {
              error: {
                code: "EMAIL_DELIVERY_FAILED",
                message:
                  "前回の送信に失敗しています。ページを少し待ってから再度送信してください。",
              },
            },
            502,
          );
        }
        return c.json(
          {
            accepted: true as const,
            duplicate: true as const,
            referenceId: claim.existingId ?? referenceId,
          },
          200,
        );
      }

      const dailyUsage = await consumeDailyUsage(
        db,
        `contact:${getUtcDateKey()}:${ipHash}`,
        CONTACT_DAILY_MAX_REQUESTS,
        getUtcNextDayIso(),
      );
      if (!dailyUsage.allowed) {
        await deletePendingDirectRequest(db, referenceId);
        return c.json(
          {
            error: {
              code: "RATE_LIMIT_EXCEEDED",
              message:
                "本日の送信上限に達しました。お急ぎの場合はお問い合わせページのメールアドレス宛にご連絡ください。",
            },
          },
          429,
        );
      }
    } catch (err: unknown) {
      console.warn(
        JSON.stringify({
          event: "direct_request_db_degraded",
          errorName: err instanceof Error ? err.name : "UnknownError",
        }),
      );
    }
  }

  try {
    const mailer = createCloudflareContactMailer({
      binding: emailBinding,
      fromAddress,
      toAddress,
    });
    await mailer.send({ input, referenceId, highDistress });
    if (db) {
      await updateDirectRequestStatus(db, referenceId, "sent").catch(
        () => undefined,
      );
    }
    console.info(
      JSON.stringify({
        event: "direct_request_sent",
        referenceId,
        roleId: input.roleId,
        kind: input.kind,
        highDistress,
      }),
    );
    return c.json(
      {
        accepted: true as const,
        referenceId,
        highDistress,
      },
      202,
    );
  } catch (err: unknown) {
    if (db) {
      await updateDirectRequestStatus(db, referenceId, "failed").catch(
        () => undefined,
      );
    }
    console.error(
      JSON.stringify({
        event: "direct_request_failed",
        referenceId,
        roleId: input.roleId,
        kind: input.kind,
        errorName: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return c.json(
      {
        error: {
          code: "EMAIL_DELIVERY_FAILED",
          message:
            "送信に失敗しました。時間をおいてもう一度お試しいただくか、専用メールアドレスへ直接ご連絡ください。",
        },
      },
      502,
    );
  }
});

app.get("/api/stripe/subscription", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const syncConfigured = Boolean(
    c.env?.DB && isValidSessionSecret(c.env?.SESSION_SECRET),
  );
  const configured =
    isBillingCheckoutFlagEnabled(c.env?.BILLING_CHECKOUT_ENABLED) &&
    isStripeSecretsReady(c.env);

  const db = c.env?.DB;
  if (!db) {
    const payload: SubscriptionSummaryDto = {
      ...DEFAULT_SUBSCRIPTION_SUMMARY,
      configured,
      syncConfigured,
    };
    return c.json(payload, 200);
  }

  try {
    const guestId = await resolveGuestIdReadOnly(c);
    const ipHash = await hashRateLimitIdentifier(getClientKey(c));
    if (!guestId) {
      const dailyAiUsed = await getDailyUsageCount(
        db,
        buildAiUsageBucketKey(getUtcDateKey(), "free", null, ipHash),
      );
      const payload: SubscriptionSummaryDto = {
        configured,
        syncConfigured,
        planTier: "free",
        status: "none",
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        dailyAiUsed,
        dailyAiLimit: getDailyAiLimitForPlan("free"),
      };
      return c.json(payload, 200);
    }

    const stored = await getStoredSubscriptionSummary(db, guestId);
    const dailyAiUsed = await getDailyUsageCount(
      db,
      buildAiUsageBucketKey(getUtcDateKey(), stored.planTier, guestId, ipHash),
    );
    const payload: SubscriptionSummaryDto = {
      configured,
      syncConfigured,
      ...stored,
      dailyAiUsed,
      dailyAiLimit: getDailyAiLimitForPlan(stored.planTier),
    };
    return c.json(payload, 200);
  } catch (err: unknown) {
    console.warn(
      JSON.stringify({
        event: "subscription_summary_degraded",
        errorName: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return c.json(
      {
        ...DEFAULT_SUBSCRIPTION_SUMMARY,
        configured,
        syncConfigured,
      } satisfies SubscriptionSummaryDto,
      200,
    );
  }
});

app.post("/api/stripe/checkout", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  if (
    !isBillingCheckoutFlagEnabled(c.env?.BILLING_CHECKOUT_ENABLED) ||
    !isStripeSecretsReady(c.env)
  ) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message:
            "決済機能は現在準備中です。無料プランはそのままお使いいただけます。",
        },
      },
      503,
    );
  }

  if (
    !(await checkRateLimit(
      c.env?.SYNC_RATE_LIMITER,
      syncRateLimiter,
      getClientKey(c),
      "sync",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "操作が集中しています。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(c, MAX_BILLING_BODY_BYTES);
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code:
            bodyResult.reason === "payload_too_large"
              ? "PAYLOAD_TOO_LARGE"
              : "INVALID_JSON",
          message: "リクエストの形式が正しくありません。",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
    );
  }

  let returnPath: unknown;
  if (bodyResult.text.trim().length > 0) {
    try {
      const parsed = JSON.parse(bodyResult.text) as Record<string, unknown>;
      returnPath = parsed?.returnPath;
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
  }

  const db = c.env.DB as D1DatabaseLike;
  const secretKey = (c.env.STRIPE_SECRET_KEY as string).trim();
  const priceId = (c.env.STRIPE_PRICE_ID as string).trim();

  try {
    const guest = await resolveOrCreateGuestSession(c);
    const stripe = createStripeClient(secretKey);
    const url = await startCheckoutSession({
      store: createD1BillingStore(db),
      gateway: createStripeGateway(stripe),
      guestId: guest.guestId,
      priceId,
      appOrigin: resolveAllowedAppOrigin(c.env, c.req.url),
      returnPath,
    });
    if (guest.setCookieHeader) {
      c.header("Set-Cookie", guest.setCookieHeader);
    }
    return c.json({ url }, 200);
  } catch (err: unknown) {
    if (err instanceof BillingError) {
      return c.json(
        { error: { code: err.code, message: err.userMessage } },
        err.status,
      );
    }
    console.error(
      JSON.stringify({
        event: "stripe_checkout_failed",
        errorName: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return c.json(
      {
        error: {
          code: "EXTERNAL_ERROR",
          message: "決済画面の準備に失敗しました。時間をおいてお試しください。",
        },
      },
      502,
    );
  }
});

app.post("/api/stripe/pass-checkout", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  if (
    !isBillingCheckoutFlagEnabled(c.env?.BILLING_CHECKOUT_ENABLED) ||
    !c.env?.DB ||
    !c.env?.STRIPE_SECRET_KEY?.trim() ||
    !c.env?.STRIPE_WEBHOOK_SECRET?.trim() ||
    !isValidSessionSecret(c.env?.SESSION_SECRET)
  ) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message:
            "30日パスの決済機能は現在準備中です。無料プランはそのままお使いいただけます。",
        },
      },
      503,
    );
  }

  if (
    !(await checkRateLimit(
      c.env?.SYNC_RATE_LIMITER,
      syncRateLimiter,
      getClientKey(c),
      "sync",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "操作が集中しています。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(c, MAX_BILLING_BODY_BYTES);
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code:
            bodyResult.reason === "payload_too_large"
              ? "PAYLOAD_TOO_LARGE"
              : "INVALID_JSON",
          message: "リクエストの形式が正しくありません。",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
    );
  }

  let returnPath: unknown;
  if (bodyResult.text.trim().length > 0) {
    try {
      const parsed = JSON.parse(bodyResult.text) as Record<string, unknown>;
      returnPath = parsed?.returnPath;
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
  }

  const db = c.env.DB as D1DatabaseLike;
  const secretKey = (c.env.STRIPE_SECRET_KEY as string).trim();

  try {
    const guest = await resolveOrCreateGuestSession(c);
    const stripe = createStripeClient(secretKey);
    const url = await startPassCheckoutSession({
      store: createD1BillingStore(db),
      gateway: createStripeGateway(stripe),
      guestId: guest.guestId,
      appOrigin: resolveAllowedAppOrigin(c.env, c.req.url),
      returnPath,
    });
    if (guest.setCookieHeader) {
      c.header("Set-Cookie", guest.setCookieHeader);
    }
    return c.json({ url }, 200);
  } catch (err: unknown) {
    if (err instanceof BillingError) {
      return c.json(
        { error: { code: err.code, message: err.userMessage } },
        err.status,
      );
    }
    console.error(
      JSON.stringify({
        event: "stripe_pass_checkout_failed",
        errorName: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return c.json(
      {
        error: {
          code: "EXTERNAL_ERROR",
          message: "決済画面の準備に失敗しました。時間をおいてお試しください。",
        },
      },
      502,
    );
  }
});

app.post("/api/stripe/portal", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  if (!isStripeSecretsReady(c.env)) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "契約管理機能は現在準備中です。",
        },
      },
      503,
    );
  }

  if (
    !(await checkRateLimit(
      c.env?.SYNC_RATE_LIMITER,
      syncRateLimiter,
      getClientKey(c),
      "sync",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "操作が集中しています。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(c, MAX_BILLING_BODY_BYTES);
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "リクエストの形式が正しくありません。",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
    );
  }

  let returnPath: unknown;
  if (bodyResult.text.trim().length > 0) {
    try {
      const parsed = JSON.parse(bodyResult.text) as Record<string, unknown>;
      returnPath = parsed?.returnPath;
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
  }

  const guestId = await resolveGuestIdReadOnly(c);
  if (!guestId) {
    return c.json(
      {
        error: {
          code: "NOT_FOUND",
          message:
            "この端末には有料プランの契約情報が見つかりませんでした。別端末で申し込まれた場合は「引き継ぎコード」で復元してください。",
        },
      },
      404,
    );
  }

  try {
    const stripe = createStripeClient(
      (c.env.STRIPE_SECRET_KEY as string).trim(),
    );
    const url = await startPortalSession({
      store: createD1BillingStore(c.env.DB as D1DatabaseLike),
      gateway: createStripeGateway(stripe),
      guestId,
      appOrigin: resolveAllowedAppOrigin(c.env, c.req.url),
      returnPath,
    });
    return c.json({ url }, 200);
  } catch (err: unknown) {
    if (err instanceof BillingError) {
      return c.json(
        { error: { code: err.code, message: err.userMessage } },
        err.status,
      );
    }
    console.error(
      JSON.stringify({
        event: "stripe_portal_failed",
        errorName: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return c.json(
      {
        error: {
          code: "EXTERNAL_ERROR",
          message: "管理画面の準備に失敗しました。時間をおいてお試しください。",
        },
      },
      502,
    );
  }
});

app.get("/api/stripe/tip-config", (c) => {
  c.header("Cache-Control", "private, no-store");
  const enabled = Boolean(
    isTippingFlagEnabled(c.env?.TIPPING_ENABLED) &&
      c.env?.DB &&
      c.env?.STRIPE_SECRET_KEY?.trim() &&
      c.env?.STRIPE_WEBHOOK_SECRET?.trim(),
  );
  return c.json({ enabled }, 200);
});

app.post("/api/stripe/tip-checkout", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  if (
    !isTippingFlagEnabled(c.env?.TIPPING_ENABLED) ||
    !c.env?.DB ||
    !c.env?.STRIPE_SECRET_KEY?.trim() ||
    !c.env?.STRIPE_WEBHOOK_SECRET?.trim()
  ) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message:
            "応援チップ（投げ銭）は現在準備中です。無料チャットはそのままお使いいただけます。",
        },
      },
      503,
    );
  }

  if (
    !(await checkRateLimit(
      c.env?.TIP_RATE_LIMITER,
      tipRateLimiter,
      getClientKey(c),
      "tip",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "操作が集中しています。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(c, MAX_BILLING_BODY_BYTES);
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code:
            bodyResult.reason === "payload_too_large"
              ? "PAYLOAD_TOO_LARGE"
              : "INVALID_JSON",
          message: "リクエストの形式が正しくありません。",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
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

  const validated = validateTipCheckoutRequest(rawBody);
  if (!validated.ok) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: validated.errors[0] ?? "入力内容を確認してください。",
          details: validated.errors,
        },
      },
      400,
    );
  }

  const db = c.env.DB as D1DatabaseLike;
  const secretKey = (c.env.STRIPE_SECRET_KEY as string).trim();

  try {
    const guest = isValidSessionSecret(c.env?.SESSION_SECRET)
      ? await resolveOrCreateGuestSession(c)
      : null;
    const stripe = createStripeClient(secretKey);
    const url = await startTipCheckoutSession({
      store: createD1BillingStore(db),
      gateway: createStripeGateway(stripe),
      guestId: guest?.guestId ?? null,
      amountJpy: validated.data.amountJpy,
      cheerTag: validated.data.cheerTag,
      roleId: validated.data.roleId,
      appOrigin: resolveAllowedAppOrigin(c.env, c.req.url),
      returnPath: validated.data.returnPath,
    });
    if (guest?.setCookieHeader) {
      c.header("Set-Cookie", guest.setCookieHeader);
    }
    return c.json({ url }, 200);
  } catch (err: unknown) {
    if (err instanceof BillingError) {
      return c.json(
        { error: { code: err.code, message: err.userMessage } },
        err.status,
      );
    }
    console.error(
      JSON.stringify({
        event: "stripe_tip_checkout_failed",
        errorName: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return c.json(
      {
        error: {
          code: "EXTERNAL_ERROR",
          message: "応援決済の準備に失敗しました。時間をおいてお試しください。",
        },
      },
      502,
    );
  }
});

app.get("/api/stripe/tip-status", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const sessionId = c.req.query("session_id")?.trim();
  if (!isValidStripeSessionId(sessionId)) {
    return c.json(
      {
        error: {
          code: "INVALID_SESSION_ID",
          message: "確認用のセッションIDが正しくありません。",
        },
      },
      400,
    );
  }

  if (!c.env?.DB) {
    return c.json({ status: "pending" as const }, 200);
  }

  const stored = await findTipEventBySessionId(c.env.DB, sessionId);
  if (!stored) {
    return c.json({ status: "pending" as const }, 200);
  }

  if (stored.guestId !== null) {
    const callerGuestId = await resolveGuestIdReadOnly(c);
    if (callerGuestId !== stored.guestId) {
      return c.json({ status: "pending" as const }, 200);
    }
  }

  return c.json(
    {
      status: "completed" as const,
      amountJpy: stored.amountJpy,
      cheerTag: stored.cheerTag,
    },
    200,
  );
});

const TICKET_ID_RE = /^[a-zA-Z0-9-]{8,64}$/;

function isDirectChatConfigured(env: WorkerEnv | undefined): boolean {
  return Boolean(
    isDirectChatFlagEnabled(env?.DIRECT_CHAT_ENABLED) &&
      env?.DB &&
      env?.STRIPE_SECRET_KEY?.trim() &&
      env?.STRIPE_WEBHOOK_SECRET?.trim(),
  );
}

async function verifyAdminAuth(
  c: Context<{ Bindings: WorkerEnv }>,
): Promise<Response | null> {
  const adminSecret = c.env?.ADMIN_SECRET?.trim();
  if (!adminSecret || adminSecret.length < MIN_ADMIN_SECRET_LENGTH) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "管理機能は現在設定されていません。",
        },
      },
      503,
    );
  }
  const authHeader = c.req.header("authorization")?.trim() ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  const supplied = match?.[1]?.trim() ?? "";
  if (!supplied || !(await timingSafeEqualStrings(supplied, adminSecret))) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "認証に失敗しました。" } },
      401,
    );
  }
  return null;
}

app.get("/api/direct-tickets/config", (c) => {
  c.header("Cache-Control", "private, no-store");
  return c.json({ enabled: isDirectChatConfigured(c.env) }, 200);
});

app.post("/api/direct-tickets/checkout", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }
  if (!isDirectChatConfigured(c.env)) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message:
            "本人に直接聞く（¥100）は現在準備中です。たっちゃんBot はそのままお使いいただけます。",
        },
      },
      503,
    );
  }
  if (
    !(await checkRateLimit(
      c.env?.SYNC_RATE_LIMITER,
      directTicketRateLimiter,
      `direct-checkout:${getClientKey(c)}`,
      "direct",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "操作が集中しています。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(
    c,
    MAX_DIRECT_TICKET_BODY_BYTES,
  );
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code:
            bodyResult.reason === "payload_too_large"
              ? "PAYLOAD_TOO_LARGE"
              : "INVALID_JSON",
          message: "リクエストの形式が正しくありません。",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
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

  const validated = validateDirectTicketDraft(rawBody);
  if (!validated.ok) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: validated.errors[0] ?? "入力内容を確認してください。",
          details: validated.errors,
        },
      },
      400,
    );
  }

  const db = c.env.DB as D1DatabaseLike;
  const secretKey = (c.env.STRIPE_SECRET_KEY as string).trim();

  try {
    const guest = isValidSessionSecret(c.env?.SESSION_SECRET)
      ? await resolveOrCreateGuestSession(c)
      : null;
    const ticketId = crypto.randomUUID();
    const ticketCode = generateTicketCode();
    const ticketCodeHash = await hashTicketCode(ticketCode);

    await createPendingDirectTicket(db, {
      id: ticketId,
      ticketCodeHash,
      guestId: guest?.guestId ?? null,
      topic: validated.data.topic,
      replyStyle: validated.data.replyStyle,
      questionText: validated.data.questionText,
    });

    const stripe = createStripeClient(secretKey);
    const checkout = await startDirectTicketCheckoutSession({
      store: createD1BillingStore(db),
      gateway: createStripeGateway(stripe),
      guestId: guest?.guestId ?? null,
      ticketId,
      appOrigin: resolveAllowedAppOrigin(c.env, c.req.url),
    });

    if (checkout.sessionId) {
      await attachStripeSessionToTicket(db, ticketId, checkout.sessionId);
    }
    if (guest?.setCookieHeader) {
      c.header("Set-Cookie", guest.setCookieHeader);
    }
    return c.json({ url: checkout.url, ticketCode }, 200);
  } catch (err: unknown) {
    if (err instanceof BillingError) {
      return c.json(
        { error: { code: err.code, message: err.userMessage } },
        err.status,
      );
    }
    console.error(
      JSON.stringify({
        event: "direct_ticket_checkout_failed",
        errorName: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return c.json(
      {
        error: {
          code: "EXTERNAL_ERROR",
          message: "決済画面の準備に失敗しました。時間をおいてお試しください。",
        },
      },
      502,
    );
  }
});

app.get("/api/direct-tickets/mine", async (c) => {
  c.header("Cache-Control", "private, no-store");
  if (!c.env?.DB) {
    return c.json({ tickets: [] }, 200);
  }
  const guestId = await resolveGuestIdReadOnly(c);
  if (!guestId) {
    return c.json({ tickets: [] }, 200);
  }
  const tickets = await listTicketsForGuest(c.env.DB, guestId);
  return c.json({ tickets }, 200);
});

app.post("/api/direct-tickets/lookup", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }
  if (!c.env?.DB) {
    return c.json(
      {
        error: { code: "SERVICE_UNAVAILABLE", message: "現在利用できません。" },
      },
      503,
    );
  }
  if (
    !(await checkRateLimit(
      c.env?.SYNC_RATE_LIMITER,
      directTicketRateLimiter,
      `direct-lookup:${getClientKey(c)}`,
      "direct",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message:
            "確認回数が上限に達しました。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(c, MAX_BILLING_BODY_BYTES);
  if (!bodyResult.ok) {
    return c.json(
      { error: { code: "INVALID_JSON", message: "形式が正しくありません。" } },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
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

  const rawCode =
    rawBody &&
    typeof rawBody === "object" &&
    "ticketCode" in rawBody &&
    typeof (rawBody as { ticketCode?: unknown }).ticketCode === "string"
      ? (rawBody as { ticketCode: string }).ticketCode
      : "";
  const normalized = normalizeTicketCode(rawCode);
  if (!normalized) {
    return c.json(
      {
        error: {
          code: "INVALID_CODE",
          message: "確認コードは DT-XXXX-XXXX の形式で入力してください。",
        },
      },
      400,
    );
  }

  const ticket = await findTicketByCodeHash(
    c.env.DB,
    await hashTicketCode(normalized),
  );
  if (!ticket) {
    return c.json(
      {
        error: {
          code: "NOT_FOUND",
          message:
            "該当する質問が見つかりませんでした（作成から30日で自動削除されます）。",
        },
      },
      404,
    );
  }
  return c.json({ ticket }, 200);
});

app.get("/api/admin/direct-tickets", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const authError = await verifyAdminAuth(c);
  if (authError !== null) {
    return authError;
  }
  if (!c.env?.DB) {
    return c.json({ tickets: [] }, 200);
  }
  const tickets = await listTicketsForAdmin(c.env.DB);
  return c.json({ tickets }, 200);
});

app.post("/api/admin/direct-tickets/:id/reply", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }
  const authError = await verifyAdminAuth(c);
  if (authError !== null) {
    return authError;
  }
  if (!c.env?.DB) {
    return c.json(
      { error: { code: "SERVICE_UNAVAILABLE", message: "DB未設定です。" } },
      503,
    );
  }
  const ticketId = c.req.param("id")?.trim() ?? "";
  if (!TICKET_ID_RE.test(ticketId)) {
    return c.json(
      { error: { code: "INVALID_ID", message: "ID形式が正しくありません。" } },
      400,
    );
  }
  const bodyResult = await readRequestTextWithLimit(
    c,
    MAX_DIRECT_TICKET_BODY_BYTES,
  );
  if (!bodyResult.ok) {
    return c.json(
      { error: { code: "INVALID_JSON", message: "形式が正しくありません。" } },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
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
  const validated = validateDirectTicketReply(rawBody);
  if (!validated.ok) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: validated.errors[0] ?? "返信内容を確認してください。",
          details: validated.errors,
        },
      },
      400,
    );
  }
  const updated = await saveAdminReplyToTicket(c.env.DB, {
    ticketId,
    replyText: validated.replyText,
  });
  if (!updated) {
    return c.json(
      {
        error: {
          code: "NOT_FOUND",
          message: "返信可能な質問が見つかりませんでした。",
        },
      },
      404,
    );
  }
  return c.json({ ticket: updated }, 200);
});

app.post("/api/stripe/webhook", async (c) => {
  // Server-to-server Stripe webhook: intentionally bypass Origin/Sec-Fetch-Site check and verify HMAC signature.
  const secretKey = c.env?.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = c.env?.STRIPE_WEBHOOK_SECRET?.trim();
  const db = c.env?.DB;
  if (!secretKey || !webhookSecret || !db) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Webhook is not configured on this environment.",
        },
      },
      503,
    );
  }

  const signature = c.req.header("stripe-signature")?.trim();
  if (!signature) {
    return c.json(
      {
        error: {
          code: "MISSING_SIGNATURE",
          message: "stripe-signature header is required.",
        },
      },
      400,
    );
  }

  const bodyResult = await readRequestTextWithLimit(
    c,
    MAX_STRIPE_WEBHOOK_BYTES,
  );
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code:
            bodyResult.reason === "payload_too_large"
              ? "PAYLOAD_TOO_LARGE"
              : "READ_ERROR",
          message: "Invalid webhook payload.",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
    );
  }

  const stripe = createStripeClient(secretKey);
  let event: Awaited<ReturnType<typeof verifyStripeWebhookEvent>>;
  try {
    event = await verifyStripeWebhookEvent({
      rawBody: bodyResult.text,
      signature,
      webhookSecret,
      stripe,
    });
  } catch {
    return c.json(
      {
        error: {
          code: "INVALID_SIGNATURE",
          message: "Signature verification failed.",
        },
      },
      400,
    );
  }

  const alertBinding = c.env?.CONTACT_EMAIL;
  const alertFrom = c.env?.CONTACT_FROM_ADDRESS?.trim();
  const alertTo = c.env?.CONTACT_TO_ADDRESS?.trim();
  const onOpsAlert =
    alertBinding && alertFrom && alertTo
      ? createOpsAlertSender({
          binding: alertBinding,
          fromAddress: alertFrom,
          toAddress: alertTo,
        })
      : undefined;

  const result = await handleStripeWebhookEvent({
    store: createD1BillingStore(db),
    gateway: createStripeGateway(stripe),
    event,
    expectedPriceId: c.env?.STRIPE_PRICE_ID?.trim(),
    onOpsAlert,
  });

  return c.json({ received: true as const, ...result }, 200);
});

app.post("/api/sync/issue", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  if (!c.env?.DB || !isValidSessionSecret(c.env?.SESSION_SECRET)) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "引き継ぎ機能は現在準備中です。",
        },
      },
      503,
    );
  }

  if (
    !(await checkRateLimit(
      c.env?.SYNC_RATE_LIMITER,
      syncRateLimiter,
      getClientKey(c),
      "sync",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "操作が集中しています。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const existingGuestId = await resolveGuestIdReadOnly(c);
  if (
    !existingGuestId ||
    !(await hasBillingCustomerOrSubscription(c.env.DB, existingGuestId))
  ) {
    return c.json(
      {
        error: {
          code: "NOT_FOUND",
          message:
            "有料プランのご契約情報が見つかりません。お申し込み後に引き継ぎコードを発行できます。",
        },
      },
      404,
    );
  }
  await touchGuestLastActive(c.env.DB, existingGuestId).catch(() => undefined);
  const syncCode = generateSyncCode();
  await saveGuestSyncCodeHash(
    c.env.DB,
    existingGuestId,
    await hashSyncCode(syncCode),
  );
  return c.json({ syncCode }, 200);
});

app.post("/api/sync/restore", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const preflightRejection = validatePostOriginAndContentType(c);
  if (preflightRejection !== null) {
    return preflightRejection;
  }

  if (!c.env?.DB || !isValidSessionSecret(c.env?.SESSION_SECRET)) {
    return c.json(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "引き継ぎ機能は現在準備中です。",
        },
      },
      503,
    );
  }

  if (
    !(await checkRateLimit(
      c.env?.SYNC_RATE_LIMITER,
      syncRateLimiter,
      getClientKey(c),
      "sync",
    ))
  ) {
    return c.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "操作が集中しています。少し時間をおいてお試しください。",
        },
      },
      429,
    );
  }

  const bodyResult = await readRequestTextWithLimit(c, MAX_BILLING_BODY_BYTES);
  if (!bodyResult.ok) {
    return c.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "引き継ぎコードの形式が正しくありません。",
        },
      },
      bodyResult.reason === "payload_too_large" ? 413 : 400,
    );
  }

  let rawCode = "";
  try {
    const parsed = JSON.parse(bodyResult.text) as Record<string, unknown>;
    rawCode = typeof parsed?.syncCode === "string" ? parsed.syncCode : "";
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

  const normalized = normalizeSyncCode(rawCode);
  const notFoundError = {
    error: {
      code: "NOT_FOUND",
      message:
        "引き継ぎコードを確認できませんでした。入力内容をご確認のうえお試しください。",
    },
  };
  if (!normalized) {
    return c.json(notFoundError, 404);
  }

  const guestId = await findGuestIdBySyncCodeHash(
    c.env.DB,
    await hashSyncCode(normalized),
  );
  if (!guestId) {
    return c.json(notFoundError, 404);
  }

  const newToken = generateGuestToken();
  await attachDeviceTokenToGuest(
    c.env.DB,
    guestId,
    await hashGuestToken(newToken),
  );
  const signed = await signGuestToken(newToken, c.env.SESSION_SECRET);
  c.header(
    "Set-Cookie",
    buildGuestCookieHeader(signed, isHttpsRequest(c.req.url)),
  );
  const planTier = await getGuestPlanTier(c.env.DB, guestId);
  return c.json({ restored: true as const, planTier }, 200);
});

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

export async function handleScheduled(
  _controller: unknown,
  env: WorkerEnv,
  ctx?: { readonly waitUntil?: (promise: Promise<unknown>) => void },
): Promise<void> {
  const db = env?.DB;
  if (!db) {
    return;
  }
  const task = Promise.all([
    cleanupExpiredOperationalRows(db),
    cleanupExpiredDirectTickets(db),
  ])
    .then(([counts, directTicketsDeleted]) => {
      console.info(
        JSON.stringify({
          event: "scheduled_cleanup_completed",
          ...counts,
          directTicketsDeleted,
        }),
      );
    })
    .catch((err: unknown) => {
      console.warn(
        JSON.stringify({
          event: "scheduled_cleanup_failed",
          errorName: err instanceof Error ? err.name : "UnknownError",
        }),
      );
    });
  if (typeof ctx?.waitUntil === "function") {
    ctx.waitUntil(task);
  } else {
    await task;
  }
}

export type AppType = typeof app;

const worker = Object.assign(app, { scheduled: handleScheduled });

export default worker;
