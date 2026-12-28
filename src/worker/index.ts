import { Hono } from "hono";
import {
  type CoachGenerationMode,
  type RunningCoachResponse,
  buildRuleBasedRunningPlan,
  validateRunningCoachRequest,
} from "../shared/running-coach.ts";
import { SHIFT_ROLES } from "../shared/shifts.ts";
import { generateRunningPlanWithGemini } from "./running-coach-ai.ts";

export interface WorkerEnv {
  readonly ENVIRONMENT?: string;
  readonly GEMINI_API_KEY?: string;
  readonly GEMINI_MODEL?: string;
}

const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_RATE_LIMIT_BUCKETS = 1000;

const rateLimitStore = new Map<string, number[]>();

export function resetRateLimitStore(): void {
  rateLimitStore.clear();
}

function checkRateLimit(clientKey: string, nowMs: number): boolean {
  const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
  const existing = rateLimitStore.get(clientKey) ?? [];
  const recent = existing.filter((timestamp) => timestamp > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitStore.set(clientKey, recent);
    return false;
  }

  if (
    !rateLimitStore.has(clientKey) &&
    rateLimitStore.size >= MAX_RATE_LIMIT_BUCKETS
  ) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey !== undefined) {
      rateLimitStore.delete(oldestKey);
    }
  }

  recent.push(nowMs);
  rateLimitStore.set(clientKey, recent);
  return true;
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

app.post("/api/shifts/running-coach", async (c) => {
  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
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

  const validation = validateRunningCoachRequest(rawBody);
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

  const forwardedFor = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
  const clientKey =
    c.req.header("cf-connecting-ip")?.trim() || forwardedFor || "local";

  if (!checkRateLimit(clientKey, Date.now())) {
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

  const apiKey = c.env?.GEMINI_API_KEY?.trim();
  let mode: CoachGenerationMode = "rule_based";
  let plan = null;

  if (apiKey) {
    plan = await generateRunningPlanWithGemini(validation.data, {
      apiKey,
      model: c.env?.GEMINI_MODEL,
    });
    if (plan !== null) {
      mode = "ai";
    }
  }

  const finalPlan = plan ?? buildRuleBasedRunningPlan(validation.data);
  const payload: RunningCoachResponse = {
    plan: finalPlan,
    mode,
    generatedAt: new Date().toISOString(),
  };

  return c.json(payload, 200);
});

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

app.onError((_err, c) => {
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
