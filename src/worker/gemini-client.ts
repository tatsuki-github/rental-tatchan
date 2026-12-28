import type { KnowledgeContextBundle } from "../shared/knowledge-context.ts";
import type { ShiftRoleId } from "../shared/shifts.ts";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const DEFAULT_GEMINI_TIMEOUT_MS = 15_000;

export interface GeminiClientOptions {
  readonly apiKey: string;
  readonly model?: string;
  readonly roleId?: ShiftRoleId;
  readonly contextBundle?: KnowledgeContextBundle;
  readonly systemInstruction?: string;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

interface GeminiResponseBody {
  readonly candidates?: ReadonlyArray<{
    readonly content?: {
      readonly parts?: ReadonlyArray<{
        readonly text?: string;
      }>;
    };
  }>;
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() ?? trimmed;
}

function logGeminiFallback(
  reason: string,
  model: string,
  roleId?: ShiftRoleId,
  status?: number,
): void {
  console.warn(
    JSON.stringify({
      event: "gemini_fallback",
      reason,
      model,
      ...(roleId !== undefined ? { roleId } : {}),
      ...(status !== undefined ? { status } : {}),
    }),
  );
}

export async function callGeminiJson<T>(
  prompt: string,
  validate: (value: unknown) => value is T,
  options: GeminiClientOptions,
): Promise<T | null> {
  const fetchFn = options.fetchImpl ?? fetch;
  const model = options.model?.trim() || DEFAULT_GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": options.apiKey,
      },
      body: JSON.stringify({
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
          temperature: 0.4,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      logGeminiFallback("http_error", model, options.roleId, response.status);
      return null;
    }

    const body = (await response.json()) as GeminiResponseBody;
    const rawText = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== "string" || rawText.trim().length === 0) {
      logGeminiFallback("empty_response", model, options.roleId);
      return null;
    }

    const parsed: unknown = JSON.parse(extractJsonText(rawText));
    if (!validate(parsed)) {
      logGeminiFallback("schema_mismatch", model, options.roleId);
      return null;
    }
    return parsed;
  } catch (err: unknown) {
    const reason =
      err instanceof DOMException && err.name === "AbortError"
        ? "timeout"
        : "exception";
    logGeminiFallback(reason, model, options.roleId);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
