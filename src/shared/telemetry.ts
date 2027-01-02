import {
  type CoachGenerationMode,
  type ValidationResult,
  isGenerationMode,
  isOneOf,
  isRecord,
} from "./shift-common.ts";
import type { ShiftRoleId } from "./shifts.ts";

export const TELEMETRY_SCHEMA_VERSION = 1;
export const MAX_TELEMETRY_EVENT_BYTES = 2 * 1024;

export type LengthBucket = "0" | "1-10" | "11-30" | "31-80" | "81+";

export type FeedbackRating = "helpful" | "needs_work";

export type FeedbackReason =
  | "too_long"
  | "off_target"
  | "too_hard"
  | "tone_mismatch"
  | "missing_option";

export type TrackedStep =
  | "select_role"
  | "coming_soon"
  | "ask_category"
  | "ask_distance"
  | "ask_level"
  | "ask_season_best"
  | "ask_weekly_mileage"
  | "ask_race_timeline"
  | "ask_sessions"
  | "ask_schedule"
  | "ask_quality_sessions"
  | "ask_quality_mix"
  | "ask_fatigue"
  | "ask_discomfort"
  | "ask_training_env"
  | "ask_focus_challenge"
  | "ask_note"
  | "ask_tutor_grade"
  | "ask_tutor_subject"
  | "ask_tutor_topic"
  | "ask_tutor_stuck"
  | "ask_tutor_style"
  | "ask_tutor_urgency"
  | "ask_tutor_level"
  | "ask_tutor_note"
  | "ask_auto_domain"
  | "ask_auto_scale"
  | "ask_auto_tool"
  | "ask_auto_pain"
  | "ask_auto_comfort"
  | "ask_auto_budget"
  | "ask_auto_frequency"
  | "ask_auto_risk"
  | "ask_auto_note"
  | "ask_life_topic"
  | "ask_life_load"
  | "ask_life_energy"
  | "ask_life_worry"
  | "ask_life_goal"
  | "ask_life_tone"
  | "ask_life_note"
  | "generating"
  | "delivered"
  | "error";

export const VALID_ROLE_IDS: readonly ShiftRoleId[] = [
  "running-coach",
  "whyly-tutor",
  "automation-engineer",
  "life-counselor",
];

export const VALID_STEPS: readonly TrackedStep[] = [
  "select_role",
  "coming_soon",
  "ask_category",
  "ask_distance",
  "ask_level",
  "ask_season_best",
  "ask_weekly_mileage",
  "ask_race_timeline",
  "ask_sessions",
  "ask_schedule",
  "ask_quality_sessions",
  "ask_quality_mix",
  "ask_fatigue",
  "ask_discomfort",
  "ask_training_env",
  "ask_focus_challenge",
  "ask_note",
  "ask_tutor_grade",
  "ask_tutor_subject",
  "ask_tutor_topic",
  "ask_tutor_stuck",
  "ask_tutor_style",
  "ask_tutor_urgency",
  "ask_tutor_level",
  "ask_tutor_note",
  "ask_auto_domain",
  "ask_auto_scale",
  "ask_auto_tool",
  "ask_auto_pain",
  "ask_auto_comfort",
  "ask_auto_budget",
  "ask_auto_frequency",
  "ask_auto_risk",
  "ask_auto_note",
  "ask_life_topic",
  "ask_life_load",
  "ask_life_energy",
  "ask_life_worry",
  "ask_life_goal",
  "ask_life_tone",
  "ask_life_note",
  "generating",
  "delivered",
  "error",
];

const VALID_LENGTH_BUCKETS: readonly LengthBucket[] = [
  "0",
  "1-10",
  "11-30",
  "31-80",
  "81+",
];

const VALID_RATINGS: readonly FeedbackRating[] = ["helpful", "needs_work"];

export const FEEDBACK_REASON_CHOICES: readonly {
  readonly value: FeedbackReason;
  readonly label: string;
}[] = [
  { value: "too_long", label: "長い・読みづらい" },
  { value: "off_target", label: "自分の状況に合わない" },
  { value: "too_hard", label: "少しむずかしい" },
  { value: "tone_mismatch", label: "口調が合わなかった" },
  { value: "missing_option", label: "ほしい選択肢がなかった" },
];

export const VALID_FEEDBACK_REASONS: readonly FeedbackReason[] =
  FEEDBACK_REASON_CHOICES.map((choice) => choice.value);

export type ShareChannel = "native" | "copy_link" | "x" | "line";

export const VALID_SHARE_CHANNELS: readonly ShareChannel[] = [
  "native",
  "copy_link",
  "x",
  "line",
];

export type TrackedIntakeDepth = "quick" | "detailed";

export const VALID_INTAKE_DEPTHS: readonly TrackedIntakeDepth[] = [
  "quick",
  "detailed",
];

export const CLIENT_TELEMETRY_EVENT_NAMES: ReadonlySet<string> = new Set([
  "role_selected",
  "step_back",
  "custom_input_opened",
  "custom_input_submitted",
  "deliverable_copied",
  "deliverable_adjusted",
  "role_restarted",
  "session_reset",
  "feedback_submitted",
  "pricing_viewed",
  "checkout_clicked",
  "portal_clicked",
  "sync_code_issued",
  "sync_code_restored",
  "request_page_viewed",
  "request_submitted",
  "share_clicked",
  "sample_previewed",
  "intake_depth_changed",
  "tip_page_viewed",
  "tip_checkout_clicked",
  "bot_starter_clicked",
  "bot_chat_completed",
  "bot_share_clicked",
  "bot_direct_cta_clicked",
]);

export type BotStarterTelemetryCategory =
  | "all"
  | "automation"
  | "running"
  | "study"
  | "life";

export type BotDirectCtaSource = "no_info" | "quota" | "action_bar";

export const VALID_BOT_STARTER_CATEGORIES: readonly BotStarterTelemetryCategory[] =
  ["all", "automation", "running", "study", "life"];

export const VALID_BOT_MODES: readonly ("ai" | "rule_based")[] = [
  "ai",
  "rule_based",
];

export const VALID_BOT_CONFIDENCES: readonly ("high" | "medium" | "none")[] = [
  "high",
  "medium",
  "none",
];

export const VALID_BOT_DIRECT_CTA_SOURCES: readonly BotDirectCtaSource[] = [
  "no_info",
  "quota",
  "action_bar",
];

export const VALID_SHIFT_REJECT_REASONS: readonly string[] = [
  "forbidden_or_media_type",
  "payload_too_large",
  "rate_limited",
  "invalid_json",
  "validation_error",
];

export const VALID_GEMINI_FALLBACK_REASONS: readonly string[] = [
  "http_error",
  "empty_response",
  "response_too_large",
  "finish_reason",
  "schema_mismatch",
  "timeout",
  "exception",
];

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RESPONSE_ID_RE = /^[a-z0-9_-]{1,40}$/i;

export type ClientTelemetryEvent =
  | {
      readonly schemaVersion: 1;
      readonly event: "role_selected";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "step_back";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
      readonly step: TrackedStep;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "custom_input_opened";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
      readonly step: TrackedStep;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "custom_input_submitted";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
      readonly step: TrackedStep;
      readonly lengthBucket: LengthBucket;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "deliverable_copied";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
      readonly mode: CoachGenerationMode;
      readonly responseId?: string;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "deliverable_adjusted";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "role_restarted";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "session_reset";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId | null;
      readonly step: TrackedStep;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "feedback_submitted";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
      readonly mode: CoachGenerationMode;
      readonly rating: FeedbackRating;
      readonly reason?: FeedbackReason;
      readonly responseId?: string;
    }
  | {
      readonly schemaVersion: 1;
      readonly event:
        | "pricing_viewed"
        | "checkout_clicked"
        | "portal_clicked"
        | "sync_code_issued"
        | "sync_code_restored";
      readonly sessionId: string;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "request_page_viewed" | "request_submitted";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId | null;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "share_clicked";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
      readonly channel: ShareChannel;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "sample_previewed";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "intake_depth_changed";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId;
      readonly depth: TrackedIntakeDepth;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "tip_page_viewed";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId | null;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "tip_checkout_clicked";
      readonly sessionId: string;
      readonly roleId: ShiftRoleId | null;
      readonly amountJpy: number;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "bot_starter_clicked";
      readonly sessionId: string;
      readonly category: BotStarterTelemetryCategory;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "bot_chat_completed";
      readonly sessionId: string;
      readonly mode: "ai" | "rule_based";
      readonly confidence: "high" | "medium" | "none";
      readonly quotaExceeded: boolean;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "bot_share_clicked";
      readonly sessionId: string;
      readonly hasExcerpt: boolean;
    }
  | {
      readonly schemaVersion: 1;
      readonly event: "bot_direct_cta_clicked";
      readonly sessionId: string;
      readonly source: BotDirectCtaSource;
    };

export function isOpaqueSessionId(value: unknown): value is string {
  return typeof value === "string" && UUID_V4_RE.test(value);
}

function isOptionalResponseId(value: unknown): value is string | undefined {
  return (
    value === undefined ||
    (typeof value === "string" && RESPONSE_ID_RE.test(value))
  );
}

export function getLengthBucket(charCount: number): LengthBucket {
  if (!Number.isFinite(charCount) || charCount <= 0) {
    return "0";
  }
  if (charCount <= 10) {
    return "1-10";
  }
  if (charCount <= 30) {
    return "11-30";
  }
  if (charCount <= 80) {
    return "31-80";
  }
  return "81+";
}

export function validateClientTelemetryEvent(
  raw: unknown,
): ValidationResult<ClientTelemetryEvent> {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["Invalid telemetry payload."] };
  }
  if (raw.schemaVersion !== TELEMETRY_SCHEMA_VERSION) {
    return { ok: false, errors: ["Unsupported schemaVersion."] };
  }
  if (!isOpaqueSessionId(raw.sessionId)) {
    return { ok: false, errors: ["Invalid sessionId."] };
  }

  const sessionId = raw.sessionId;
  const event = raw.event;

  switch (event) {
    case "role_selected":
      if (!isOneOf(raw.roleId, VALID_ROLE_IDS)) {
        return { ok: false, errors: ["Invalid roleId."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
        },
      };

    case "step_back":
    case "custom_input_opened":
      if (
        !isOneOf(raw.roleId, VALID_ROLE_IDS) ||
        !isOneOf(raw.step, VALID_STEPS)
      ) {
        return { ok: false, errors: ["Invalid roleId or step."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
          step: raw.step,
        },
      };

    case "custom_input_submitted":
      if (
        !isOneOf(raw.roleId, VALID_ROLE_IDS) ||
        !isOneOf(raw.step, VALID_STEPS) ||
        !isOneOf(raw.lengthBucket, VALID_LENGTH_BUCKETS)
      ) {
        return {
          ok: false,
          errors: ["Invalid roleId, step, or lengthBucket."],
        };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
          step: raw.step,
          lengthBucket: raw.lengthBucket,
        },
      };

    case "deliverable_copied":
      if (
        !isOneOf(raw.roleId, VALID_ROLE_IDS) ||
        !isGenerationMode(raw.mode) ||
        !isOptionalResponseId(raw.responseId)
      ) {
        return { ok: false, errors: ["Invalid deliverable_copied fields."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
          mode: raw.mode,
          ...(raw.responseId !== undefined
            ? { responseId: raw.responseId }
            : {}),
        },
      };

    case "deliverable_adjusted":
    case "role_restarted":
      if (!isOneOf(raw.roleId, VALID_ROLE_IDS)) {
        return { ok: false, errors: ["Invalid roleId."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
        },
      };

    case "session_reset": {
      const roleId =
        raw.roleId === null
          ? null
          : isOneOf(raw.roleId, VALID_ROLE_IDS)
            ? raw.roleId
            : undefined;
      if (roleId === undefined || !isOneOf(raw.step, VALID_STEPS)) {
        return { ok: false, errors: ["Invalid session_reset fields."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId,
          step: raw.step,
        },
      };
    }

    case "feedback_submitted": {
      if (
        !isOneOf(raw.roleId, VALID_ROLE_IDS) ||
        !isGenerationMode(raw.mode) ||
        !isOneOf(raw.rating, VALID_RATINGS) ||
        !isOptionalResponseId(raw.responseId)
      ) {
        return { ok: false, errors: ["Invalid feedback_submitted fields."] };
      }
      if (raw.rating === "helpful" && raw.reason !== undefined) {
        return {
          ok: false,
          errors: ["reason is only allowed for needs_work ratings."],
        };
      }
      if (
        raw.reason !== undefined &&
        !isOneOf(raw.reason, VALID_FEEDBACK_REASONS)
      ) {
        return { ok: false, errors: ["Invalid feedback reason."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
          mode: raw.mode,
          rating: raw.rating,
          ...(raw.reason !== undefined ? { reason: raw.reason } : {}),
          ...(raw.responseId !== undefined
            ? { responseId: raw.responseId }
            : {}),
        },
      };
    }

    case "pricing_viewed":
    case "checkout_clicked":
    case "portal_clicked":
    case "sync_code_issued":
    case "sync_code_restored":
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
        },
      };

    case "request_page_viewed":
    case "request_submitted": {
      const roleId =
        raw.roleId === null
          ? null
          : isOneOf(raw.roleId, VALID_ROLE_IDS)
            ? raw.roleId
            : undefined;
      if (roleId === undefined) {
        return { ok: false, errors: ["Invalid roleId."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId,
        },
      };
    }

    case "share_clicked":
      if (
        !isOneOf(raw.roleId, VALID_ROLE_IDS) ||
        !isOneOf(raw.channel, VALID_SHARE_CHANNELS)
      ) {
        return { ok: false, errors: ["Invalid share_clicked fields."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
          channel: raw.channel,
        },
      };

    case "sample_previewed":
      if (!isOneOf(raw.roleId, VALID_ROLE_IDS)) {
        return { ok: false, errors: ["Invalid roleId."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
        },
      };

    case "intake_depth_changed":
      if (
        !isOneOf(raw.roleId, VALID_ROLE_IDS) ||
        !isOneOf(raw.depth, VALID_INTAKE_DEPTHS)
      ) {
        return {
          ok: false,
          errors: ["Invalid intake_depth_changed fields."],
        };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId: raw.roleId,
          depth: raw.depth,
        },
      };

    case "tip_page_viewed": {
      const roleId =
        raw.roleId === null
          ? null
          : isOneOf(raw.roleId, VALID_ROLE_IDS)
            ? raw.roleId
            : undefined;
      if (roleId === undefined) {
        return { ok: false, errors: ["Invalid roleId."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId,
        },
      };
    }

    case "tip_checkout_clicked": {
      const roleId =
        raw.roleId === null
          ? null
          : isOneOf(raw.roleId, VALID_ROLE_IDS)
            ? raw.roleId
            : undefined;
      if (
        roleId === undefined ||
        typeof raw.amountJpy !== "number" ||
        !Number.isInteger(raw.amountJpy) ||
        raw.amountJpy <= 0 ||
        raw.amountJpy > 100_000
      ) {
        return { ok: false, errors: ["Invalid tip_checkout_clicked fields."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          roleId,
          amountJpy: raw.amountJpy,
        },
      };
    }

    case "bot_starter_clicked":
      if (!isOneOf(raw.category, VALID_BOT_STARTER_CATEGORIES)) {
        return { ok: false, errors: ["Invalid bot_starter_clicked category."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          category: raw.category,
        },
      };

    case "bot_chat_completed":
      if (
        !isOneOf(raw.mode, VALID_BOT_MODES) ||
        !isOneOf(raw.confidence, VALID_BOT_CONFIDENCES) ||
        typeof raw.quotaExceeded !== "boolean"
      ) {
        return { ok: false, errors: ["Invalid bot_chat_completed fields."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          mode: raw.mode,
          confidence: raw.confidence,
          quotaExceeded: raw.quotaExceeded,
        },
      };

    case "bot_share_clicked":
      if (typeof raw.hasExcerpt !== "boolean") {
        return { ok: false, errors: ["Invalid bot_share_clicked fields."] };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          hasExcerpt: raw.hasExcerpt,
        },
      };

    case "bot_direct_cta_clicked":
      if (!isOneOf(raw.source, VALID_BOT_DIRECT_CTA_SOURCES)) {
        return {
          ok: false,
          errors: ["Invalid bot_direct_cta_clicked source."],
        };
      }
      return {
        ok: true,
        data: {
          schemaVersion: 1,
          event,
          sessionId,
          source: raw.source,
        },
      };

    default:
      return { ok: false, errors: ["Unknown telemetry event."] };
  }
}
