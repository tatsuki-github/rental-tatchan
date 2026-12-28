import { type Context, Hono } from "hono";
import {
  type AutomationBlueprint,
  type AutomationEngineerResponse,
  buildRuleBasedAutomationBlueprint,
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
  buildRuleBasedLifeCounselorNote,
  isHighDistressContext,
  validateLifeCounselorRequest,
} from "../shared/life-counselor.ts";
import {
  type RunningCoachPlan,
  type RunningCoachResponse,
  buildRuleBasedRunningPlan,
  validateRunningCoachRequest,
} from "../shared/running-coach.ts";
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
  validateWhylyTutorRequest,
} from "../shared/whyly-tutor.ts";
import { generateAutomationBlueprintWithGemini } from "./automation-engineer-ai.ts";
import type { GeminiClientOptions } from "./gemini-client.ts";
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
}

const RATE_LIMIT_MAX_REQUESTS = 10;
const EVENT_RATE_LIMIT_MAX_REQUESTS = 60;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_RATE_LIMIT_BUCKETS = 1000;
const MAX_REQUEST_BODY_BYTES = 16 * 1024;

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

export function resetRateLimitStore(): void {
  shiftRateLimiter.clear();
  eventRateLimiter.clear();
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
  c.header("Cache-Control", "no-store");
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
    let mode: CoachGenerationMode = "rule_based";
    let aiResult: TResult | null = null;
    let contextBundle: KnowledgeContextBundle | undefined;

    if (apiKey) {
      const provider = config.knowledgeProvider ?? defaultKnowledgeProvider;
      try {
        contextBundle = await provider.retrieve({
          roleId: config.roleId,
          queryTerms: config.extractQueryTerms(validation.data),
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
      aiResult = await config.generateWithAi(validation.data, {
        apiKey,
        model: c.env?.GEMINI_MODEL,
        roleId: config.roleId,
        contextBundle,
      });
      if (aiResult !== null) {
        mode = "ai";
      }
    }

    const finalResult = aiResult ?? config.buildFallback(validation.data);
    const latencyMs = Math.max(0, Date.now() - startedAt);
    const sessionId = getOptionalSessionId(c);
    const highDistress = config.isHighDistress?.(validation.data);

    console.info(
      JSON.stringify({
        event: "shift_generation_completed",
        roleId: config.roleId,
        mode,
        latencyMs,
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

    return c.json(
      config.buildResponse(finalResult, mode, new Date().toISOString()),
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
    ],
  }),
);

app.post(
  "/api/shifts/whyly-tutor",
  createShiftHandler({
    roleId: "whyly-tutor",
    validate: validateWhylyTutorRequest,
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
  }),
);

app.post(
  "/api/shifts/automation-engineer",
  createShiftHandler({
    roleId: "automation-engineer",
    validate: validateAutomationEngineerRequest,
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
  }),
);

app.post(
  "/api/shifts/life-counselor",
  createShiftHandler({
    roleId: "life-counselor",
    validate: validateLifeCounselorRequest,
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
