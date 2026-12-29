import type { KnowledgeContextBundle } from "../shared/knowledge-context.ts";
import type { ShiftRoleId } from "../shared/shifts.ts";
import type { UpstreamOutcome } from "./ai-resilience.ts";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_RETRIES = 1;
const MAX_ALLOWED_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 250;
const MAX_RETRY_DELAY_MS = 2_000;
export const MAX_GEMINI_RESPONSE_BYTES = 256 * 1024;
// Never retry HTTP 429 during traffic spikes; retrying amplifies upstream overload.
const RETRYABLE_HTTP_STATUSES: ReadonlySet<number> = new Set([503]);
const FINISH_REASON_RE = /^[A-Z0-9_]{1,40}$/;
const MODEL_NAME_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
const DIGITS_ONLY_RE = /^\d+$/;

export interface GeminiClientOptions {
  readonly apiKey: string;
  readonly model?: string;
  readonly roleId?: ShiftRoleId;
  readonly contextBundle?: KnowledgeContextBundle;
  readonly systemInstruction?: string;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly retryDelayMs?: number;
  readonly onUpstreamOutcome?: (outcome: UpstreamOutcome) => void;
}

interface GeminiUsageMetadata {
  readonly promptTokenCount?: unknown;
  readonly candidatesTokenCount?: unknown;
  readonly totalTokenCount?: unknown;
}

interface GeminiResponseBody {
  readonly candidates?: ReadonlyArray<{
    readonly finishReason?: unknown;
    readonly content?: {
      readonly parts?: ReadonlyArray<{
        readonly text?: string;
      }>;
    };
  }>;
  readonly usageMetadata?: GeminiUsageMetadata;
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  // Linear-time fence stripping avoids cubic regex backtracking on unclosed code fences.
  if (!trimmed.startsWith("```") || !trimmed.endsWith("```")) {
    return trimmed;
  }
  const firstNewline = trimmed.indexOf("\n");
  if (firstNewline === -1 || trimmed.length <= firstNewline + 3) {
    return trimmed;
  }
  const header = trimmed.slice(3, firstNewline).trim().toLowerCase();
  if (header.length > 0 && header !== "json") {
    return trimmed;
  }
  return trimmed.slice(firstNewline + 1, -3).trim();
}

export function resolveGeminiModelName(rawModel: string | undefined): string {
  const trimmed = rawModel?.trim();
  return trimmed && MODEL_NAME_RE.test(trimmed)
    ? trimmed
    : DEFAULT_GEMINI_MODEL;
}

function parseRetryAfterMs(response: Response, fallbackMs: number): number {
  const raw = response.headers?.get("retry-after")?.trim();
  if (raw && DIGITS_ONLY_RE.test(raw)) {
    return Math.min(MAX_RETRY_DELAY_MS, Number(raw) * 1000);
  }
  return Math.min(MAX_RETRY_DELAY_MS, fallbackMs);
}

function toNonNegativeInt(value: unknown): number | undefined {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    Number.isFinite(value) &&
    value >= 0
    ? value
    : undefined;
}

function sanitizeFinishReason(value: unknown): string | undefined {
  return typeof value === "string" && FINISH_REASON_RE.test(value)
    ? value
    : undefined;
}

function logGeminiFallback(
  reason: string,
  model: string,
  attempts: number,
  roleId?: ShiftRoleId,
  status?: number,
): void {
  console.warn(
    JSON.stringify({
      event: "gemini_fallback",
      reason,
      model,
      attempts,
      ...(roleId !== undefined ? { roleId } : {}),
      ...(status !== undefined ? { status } : {}),
    }),
  );
}

function logGeminiCompleted(params: {
  readonly model: string;
  readonly roleId?: ShiftRoleId;
  readonly attempts: number;
  readonly latencyMs: number;
  readonly promptTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly finishReason?: string;
}): void {
  console.info(
    JSON.stringify({
      event: "gemini_call_completed",
      model: params.model,
      attempts: params.attempts,
      latencyMs: params.latencyMs,
      ...(params.roleId !== undefined ? { roleId: params.roleId } : {}),
      ...(params.promptTokens !== undefined
        ? { promptTokens: params.promptTokens }
        : {}),
      ...(params.outputTokens !== undefined
        ? { outputTokens: params.outputTokens }
        : {}),
      ...(params.totalTokens !== undefined
        ? { totalTokens: params.totalTokens }
        : {}),
      ...(params.finishReason !== undefined
        ? { finishReason: params.finishReason }
        : {}),
    }),
  );
}

async function readResponseTextWithLimit(
  response: Response,
  maxBytes: number,
): Promise<
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: "response_too_large" }
> {
  const contentLength = response.headers?.get("content-length")?.trim();
  if (
    contentLength !== undefined &&
    /^\d+$/.test(contentLength) &&
    Number(contentLength) > maxBytes
  ) {
    await response.body?.cancel().catch(() => undefined);
    return { ok: false, reason: "response_too_large" };
  }

  const body = response.body;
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
        return { ok: false, reason: "response_too_large" };
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

function sleepWithAbort(delayMs: number, signal: AbortSignal): Promise<void> {
  if (delayMs <= 0 || signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export async function callGeminiJson<T>(
  prompt: string,
  validate: (value: unknown) => value is T,
  options: GeminiClientOptions,
): Promise<T | null> {
  const fetchFn = options.fetchImpl ?? fetch;
  const model = resolveGeminiModelName(options.model);
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;
  const maxRetries = Math.min(
    MAX_ALLOWED_RETRIES,
    Math.max(0, options.maxRetries ?? DEFAULT_MAX_RETRIES),
  );
  const retryDelayMs = Math.min(
    MAX_RETRY_DELAY_MS,
    Math.max(0, options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS),
  );

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const requestBody = JSON.stringify({
    ...(options.systemInstruction
      ? {
          system_instruction: {
            parts: [{ text: options.systemInstruction }],
          },
        }
      : {}),
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      // gemini-3.5-flash-lite ignores custom temperature/top-p/top-k; rely on model defaults.
    },
  });

  let attempts = 0;

  try {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      attempts = attempt + 1;
      const response = await fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": options.apiKey,
        },
        body: requestBody,
        signal: controller.signal,
      });

      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        const canRetry =
          attempt < maxRetries &&
          RETRYABLE_HTTP_STATUSES.has(response.status) &&
          !controller.signal.aborted;
        if (canRetry) {
          const delayMs = parseRetryAfterMs(
            response,
            retryDelayMs * (attempt + 1),
          );
          await sleepWithAbort(delayMs, controller.signal);
          if (!controller.signal.aborted) {
            continue;
          }
          options.onUpstreamOutcome?.("transient_error");
          logGeminiFallback("timeout", model, attempts, options.roleId);
          return null;
        }
        logGeminiFallback(
          "http_error",
          model,
          attempts,
          options.roleId,
          response.status,
        );
        if (response.status === 429) {
          options.onUpstreamOutcome?.("rate_limited");
        } else if (response.status >= 500) {
          options.onUpstreamOutcome?.("transient_error");
        }
        return null;
      }

      const textResult = await readResponseTextWithLimit(
        response,
        MAX_GEMINI_RESPONSE_BYTES,
      );
      if (!textResult.ok) {
        logGeminiFallback(textResult.reason, model, attempts, options.roleId);
        return null;
      }

      const body = JSON.parse(textResult.text) as GeminiResponseBody;
      const firstCandidate = body.candidates?.[0];
      const finishReason = sanitizeFinishReason(firstCandidate?.finishReason);
      if (
        firstCandidate?.finishReason !== undefined &&
        finishReason !== "STOP"
      ) {
        logGeminiFallback("finish_reason", model, attempts, options.roleId);
        return null;
      }

      const rawText = firstCandidate?.content?.parts?.[0]?.text;
      if (typeof rawText !== "string" || rawText.trim().length === 0) {
        logGeminiFallback("empty_response", model, attempts, options.roleId);
        return null;
      }

      const parsed: unknown = JSON.parse(extractJsonText(rawText));
      if (!validate(parsed)) {
        logGeminiFallback("schema_mismatch", model, attempts, options.roleId);
        return null;
      }

      options.onUpstreamOutcome?.("success");
      logGeminiCompleted({
        model,
        roleId: options.roleId,
        attempts,
        latencyMs: Math.max(0, Date.now() - startedAt),
        promptTokens: toNonNegativeInt(body.usageMetadata?.promptTokenCount),
        outputTokens: toNonNegativeInt(
          body.usageMetadata?.candidatesTokenCount,
        ),
        totalTokens: toNonNegativeInt(body.usageMetadata?.totalTokenCount),
        finishReason,
      });
      return parsed;
    }

    return null;
  } catch (err: unknown) {
    const reason =
      (err instanceof DOMException && err.name === "AbortError") ||
      controller.signal.aborted
        ? "timeout"
        : "exception";
    options.onUpstreamOutcome?.("transient_error");
    logGeminiFallback(reason, model, attempts, options.roleId);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
