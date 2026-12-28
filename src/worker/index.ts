import { type Context, Hono } from "hono";
import {
  type AutomationBlueprint,
  type AutomationEngineerResponse,
  buildRuleBasedAutomationBlueprint,
  validateAutomationEngineerRequest,
} from "../shared/automation-engineer.ts";
import {
  type LifeCounselorNote,
  type LifeCounselorResponse,
  buildRuleBasedLifeCounselorNote,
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
import { SHIFT_ROLES } from "../shared/shifts.ts";
import {
  type WhylyTutorPlan,
  type WhylyTutorResponse,
  buildRuleBasedWhylyTutorPlan,
  validateWhylyTutorRequest,
} from "../shared/whyly-tutor.ts";
import { generateAutomationBlueprintWithGemini } from "./automation-engineer-ai.ts";
import type { GeminiClientOptions } from "./gemini-client.ts";
import { generateLifeCounselorNoteWithGemini } from "./life-counselor-ai.ts";
import { generateRunningPlanWithGemini } from "./running-coach-ai.ts";
import { generateWhylyTutorPlanWithGemini } from "./whyly-tutor-ai.ts";

export interface WorkerEnv {
  readonly ENVIRONMENT?: string;
  readonly GEMINI_API_KEY?: string;
  readonly GEMINI_MODEL?: string;
}

const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_RATE_LIMIT_BUCKETS = 1000;
const MAX_REQUEST_BODY_BYTES = 16 * 1024;

const rateLimitStore = new Map<string, number[]>();

export function resetRateLimitStore(): void {
  rateLimitStore.clear();
}

function pruneExpiredBuckets(windowStart: number): void {
  for (const [key, timestamps] of rateLimitStore.entries()) {
    const active = timestamps.filter((timestamp) => timestamp > windowStart);
    if (active.length === 0) {
      rateLimitStore.delete(key);
    } else if (active.length !== timestamps.length) {
      rateLimitStore.set(key, active);
    }
  }
}

function checkRateLimit(clientKey: string, nowMs: number): boolean {
  const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
  const existing = rateLimitStore.get(clientKey) ?? [];
  const recent = existing.filter((timestamp) => timestamp > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitStore.delete(clientKey);
    rateLimitStore.set(clientKey, recent);
    return false;
  }

  if (
    !rateLimitStore.has(clientKey) &&
    rateLimitStore.size >= MAX_RATE_LIMIT_BUCKETS
  ) {
    pruneExpiredBuckets(windowStart);
    if (rateLimitStore.size >= MAX_RATE_LIMIT_BUCKETS) {
      const oldestKey = rateLimitStore.keys().next().value;
      if (oldestKey !== undefined) {
        rateLimitStore.delete(oldestKey);
      }
    }
  }

  recent.push(nowMs);
  rateLimitStore.delete(clientKey);
  rateLimitStore.set(clientKey, recent);
  return true;
}

function getClientKey(c: Context<{ Bindings: WorkerEnv }>): string {
  const forwardedFor = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
  return c.req.header("cf-connecting-ip")?.trim() || forwardedFor || "local";
}

interface ShiftHandlerConfig<TReq, TResult, TRes> {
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
}

function createShiftHandler<TReq, TResult, TRes>(
  config: ShiftHandlerConfig<TReq, TResult, TRes>,
) {
  return async (c: Context<{ Bindings: WorkerEnv }>) => {
    const contentLengthHeader = c.req.header("content-length");
    if (contentLengthHeader !== undefined) {
      const contentLength = Number(contentLengthHeader);
      if (
        Number.isFinite(contentLength) &&
        contentLength > MAX_REQUEST_BODY_BYTES
      ) {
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
    }

    if (!checkRateLimit(getClientKey(c), Date.now())) {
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
    try {
      const rawText = await c.req.text();
      if (
        new TextEncoder().encode(rawText).byteLength > MAX_REQUEST_BODY_BYTES
      ) {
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
      rawBody = JSON.parse(rawText);
    } catch {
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

    const apiKey = c.env?.GEMINI_API_KEY?.trim();
    let mode: CoachGenerationMode = "rule_based";
    let aiResult: TResult | null = null;

    if (apiKey) {
      aiResult = await config.generateWithAi(validation.data, {
        apiKey,
        model: c.env?.GEMINI_MODEL,
      });
      if (aiResult !== null) {
        mode = "ai";
      }
    }

    const finalResult = aiResult ?? config.buildFallback(validation.data);
    return c.json(
      config.buildResponse(finalResult, mode, new Date().toISOString()),
      200,
    );
  };
}

const app = new Hono<{ Bindings: WorkerEnv }>();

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

app.post(
  "/api/shifts/running-coach",
  createShiftHandler({
    validate: validateRunningCoachRequest,
    generateWithAi: generateRunningPlanWithGemini,
    buildFallback: buildRuleBasedRunningPlan,
    buildResponse: (
      plan: RunningCoachPlan,
      mode,
      generatedAt,
    ): RunningCoachResponse => ({ plan, mode, generatedAt }),
  }),
);

app.post(
  "/api/shifts/whyly-tutor",
  createShiftHandler({
    validate: validateWhylyTutorRequest,
    generateWithAi: generateWhylyTutorPlanWithGemini,
    buildFallback: buildRuleBasedWhylyTutorPlan,
    buildResponse: (
      plan: WhylyTutorPlan,
      mode,
      generatedAt,
    ): WhylyTutorResponse => ({ plan, mode, generatedAt }),
  }),
);

app.post(
  "/api/shifts/automation-engineer",
  createShiftHandler({
    validate: validateAutomationEngineerRequest,
    generateWithAi: generateAutomationBlueprintWithGemini,
    buildFallback: buildRuleBasedAutomationBlueprint,
    buildResponse: (
      blueprint: AutomationBlueprint,
      mode,
      generatedAt,
    ): AutomationEngineerResponse => ({ blueprint, mode, generatedAt }),
  }),
);

app.post(
  "/api/shifts/life-counselor",
  createShiftHandler({
    validate: validateLifeCounselorRequest,
    generateWithAi: generateLifeCounselorNoteWithGemini,
    buildFallback: buildRuleBasedLifeCounselorNote,
    buildResponse: (
      note: LifeCounselorNote,
      mode,
      generatedAt,
    ): LifeCounselorResponse => ({ note, mode, generatedAt }),
  }),
);

app.notFound((c) => {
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
