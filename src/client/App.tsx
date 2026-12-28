import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  type AutomationEngineerResponse,
  isAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import {
  type LifeCounselorRequest,
  type LifeCounselorResponse,
  enforceSafetyNotice,
  isLifeCounselorNote,
} from "../shared/life-counselor.ts";
import {
  type RunningCoachResponse,
  isRunningCoachPlan,
} from "../shared/running-coach.ts";
import {
  type ChatDeliverable,
  type CopyStatus,
  type QuickReplyOption,
  type ShiftGenerateEffect,
  applyQuickReply,
  canGoBackOneStep,
  closeCustomInput,
  completeGeneration,
  createInitialChatState,
  failGeneration,
  formatDeliverableAsText,
  getCustomInputConfig,
  getGeneratingStatusText,
  getIntakeProgress,
  getLatestDeliverable,
  getQuickReplies,
  goBackOneStep,
  submitCustomInput,
} from "../shared/shift-chat.ts";
import {
  isGenerationMode,
  isNonEmptyString,
  isRecord,
} from "../shared/shift-common.ts";
import {
  SHIFT_ROLES,
  type ShiftRole,
  type ShiftRoleId,
  findShiftRoleById,
} from "../shared/shifts.ts";
import {
  type WhylyTutorResponse,
  isWhylyTutorPlan,
} from "../shared/whyly-tutor.ts";
import { ChatMessageList } from "./components/ChatMessageList.tsx";
import { QuickReplyDock } from "./components/QuickReplyDock.tsx";

const DEFAULT_API_ERROR_MESSAGE =
  "作成に失敗しました。少し時間をおいてお試しください。";

const SHIFT_ENDPOINT_MAP: Readonly<Record<ShiftRoleId, string>> = {
  "running-coach": "/api/shifts/running-coach",
  "whyly-tutor": "/api/shifts/whyly-tutor",
  "automation-engineer": "/api/shifts/automation-engineer",
  "life-counselor": "/api/shifts/life-counselor",
};

function extractApiErrorMessages(rawErr: unknown): readonly string[] {
  if (!isRecord(rawErr)) {
    return [DEFAULT_API_ERROR_MESSAGE];
  }
  const errorField = rawErr.error;
  if (!isRecord(errorField)) {
    return [DEFAULT_API_ERROR_MESSAGE];
  }
  if (Array.isArray(errorField.details)) {
    const validDetails = Array.from(
      new Set(
        errorField.details.filter(isNonEmptyString).map((item) => item.trim()),
      ),
    );
    if (validDetails.length > 0) {
      return validDetails;
    }
  }
  if (isNonEmptyString(errorField.message)) {
    return [errorField.message.trim()];
  }
  return [DEFAULT_API_ERROR_MESSAGE];
}

const ISO_8601_UTC_OR_OFFSET_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function isIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_8601_UTC_OR_OFFSET_RE.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    return false;
  }
  const [datePart] = value.split("T");
  const [year, month, day] = (datePart ?? "").split("-").map(Number);
  const check = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === (month ?? 1) - 1 &&
    check.getUTCDate() === day
  );
}

function parseRunningCoachResponse(
  value: unknown,
): RunningCoachResponse | null {
  if (
    !isRecord(value) ||
    !isGenerationMode(value.mode) ||
    !isIsoTimestamp(value.generatedAt) ||
    !isRunningCoachPlan(value.plan)
  ) {
    return null;
  }
  const uniqueDays = new Set(value.plan.weeklyMenu.map((item) => item.day));
  if (uniqueDays.size !== value.plan.weeklyMenu.length) {
    return null;
  }
  return {
    plan: value.plan,
    mode: value.mode,
    generatedAt: value.generatedAt,
  };
}

function parseWhylyTutorResponse(value: unknown): WhylyTutorResponse | null {
  if (
    !isRecord(value) ||
    !isGenerationMode(value.mode) ||
    !isIsoTimestamp(value.generatedAt) ||
    !isWhylyTutorPlan(value.plan)
  ) {
    return null;
  }
  return {
    plan: value.plan,
    mode: value.mode,
    generatedAt: value.generatedAt,
  };
}

function parseAutomationResponse(
  value: unknown,
): AutomationEngineerResponse | null {
  if (
    !isRecord(value) ||
    !isGenerationMode(value.mode) ||
    !isIsoTimestamp(value.generatedAt) ||
    !isAutomationBlueprint(value.blueprint)
  ) {
    return null;
  }
  return {
    blueprint: value.blueprint,
    mode: value.mode,
    generatedAt: value.generatedAt,
  };
}

function parseLifeCounselorResponse(
  value: unknown,
  request: LifeCounselorRequest,
): LifeCounselorResponse | null {
  if (
    !isRecord(value) ||
    !isGenerationMode(value.mode) ||
    !isIsoTimestamp(value.generatedAt) ||
    !isLifeCounselorNote(value.note)
  ) {
    return null;
  }
  return {
    note: enforceSafetyNotice(value.note, request),
    mode: value.mode,
    generatedAt: value.generatedAt,
  };
}

function parseDeliverable(
  payload: ShiftGenerateEffect,
  rawData: unknown,
): ChatDeliverable | null {
  switch (payload.kind) {
    case "running-coach": {
      const response = parseRunningCoachResponse(rawData);
      return response
        ? { roleId: "running-coach", request: payload.request, response }
        : null;
    }
    case "whyly-tutor": {
      const response = parseWhylyTutorResponse(rawData);
      return response
        ? { roleId: "whyly-tutor", request: payload.request, response }
        : null;
    }
    case "automation-engineer": {
      const response = parseAutomationResponse(rawData);
      return response
        ? { roleId: "automation-engineer", request: payload.request, response }
        : null;
    }
    case "life-counselor": {
      const response = parseLifeCounselorResponse(rawData, payload.request);
      return response
        ? { roleId: "life-counselor", request: payload.request, response }
        : null;
    }
  }
}

interface AppProps {
  readonly roles?: readonly ShiftRole[];
}

export function App({ roles = SHIFT_ROLES }: AppProps) {
  const [chatState, setChatState] = useState(() =>
    createInitialChatState(roles),
  );
  const [customInput, setCustomInput] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");

  const stateRef = useRef(chatState);
  stateRef.current = chatState;
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const copyTokenRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      copyTokenRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      inFlightRef.current = false;
    };
  }, []);

  const selectedRole = findShiftRoleById(roles, chatState.selectedRoleId);
  const intakeProgress = getIntakeProgress(chatState.step);
  const canGoBack = canGoBackOneStep(chatState.step);
  const customInputConfig = getCustomInputConfig(chatState.step);
  const quickReplies = getQuickReplies(chatState, roles, copyStatus);
  const generatingText = getGeneratingStatusText(chatState.selectedRoleId);
  const showResetButton =
    chatState.step !== "select_role" || chatState.messages.length > 1;

  const statusBadgeText =
    selectedRole?.status === "available"
      ? `出勤中: ${selectedRole.title}`
      : selectedRole?.status === "coming_soon"
        ? `準備中: ${selectedRole.title}`
        : "待機中";

  const requestDeliverable = async (payload: ShiftGenerateEffect) => {
    if (inFlightRef.current) {
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current?.abort();
    abortControllerRef.current = controller;
    inFlightRef.current = true;

    try {
      const res = await fetch(SHIFT_ENDPOINT_MAP[payload.kind], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload.request),
        signal: controller.signal,
      });

      if (abortControllerRef.current !== controller) {
        return;
      }

      if (!res.ok) {
        const rawErr: unknown = await res.json().catch(() => null);
        if (abortControllerRef.current !== controller) {
          return;
        }
        setChatState((prev) =>
          failGeneration(prev, extractApiErrorMessages(rawErr)),
        );
        return;
      }

      const rawData: unknown = await res.json().catch(() => null);
      if (abortControllerRef.current !== controller) {
        return;
      }

      const deliverable = parseDeliverable(payload, rawData);
      if (!deliverable) {
        setChatState((prev) =>
          failGeneration(prev, [
            "データの受け取りに失敗しました。少し時間をおいてお試しください。",
          ]),
        );
        return;
      }

      setChatState((prev) => completeGeneration(prev, deliverable));
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (abortControllerRef.current !== controller) {
        return;
      }
      setChatState((prev) =>
        failGeneration(prev, [
          "通信エラーが発生しました。ネットワーク状態を確認して再度お試しください。",
        ]),
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        inFlightRef.current = false;
      }
    }
  };

  const handleCopyLatestDeliverable = async () => {
    const latest = getLatestDeliverable(stateRef.current.messages);
    if (!latest) {
      return;
    }

    copyTokenRef.current += 1;
    const token = copyTokenRef.current;

    try {
      const text = formatDeliverableAsText(latest.deliverable);
      await navigator.clipboard.writeText(text);
      if (isMountedRef.current && copyTokenRef.current === token) {
        setCopyStatus("copied");
      }
    } catch {
      if (isMountedRef.current && copyTokenRef.current === token) {
        setCopyStatus("failed");
      }
    }
  };

  const handleSelectOption = (option: QuickReplyOption) => {
    const current = stateRef.current;
    if (current.step === "generating") {
      return;
    }

    if (option.kind !== "copy_deliverable") {
      copyTokenRef.current += 1;
      setCopyStatus("idle");
    }

    const transition = applyQuickReply(current, option, roles);
    stateRef.current = transition.state;
    setChatState(transition.state);
    setCustomInput("");
    setCustomError(null);

    if (transition.effect.kind === "generate") {
      void requestDeliverable(transition.effect.payload);
    } else if (transition.effect.kind === "copy_deliverable") {
      void handleCopyLatestDeliverable();
    }
  };

  const handleGoBack = () => {
    const next = goBackOneStep(stateRef.current);
    stateRef.current = next;
    setChatState(next);
    setCustomInput("");
    setCustomError(null);
    copyTokenRef.current += 1;
    setCopyStatus("idle");
  };

  const handleCustomInputSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submission = submitCustomInput(stateRef.current, customInput);
    if (!submission.ok) {
      setCustomError(submission.error);
      return;
    }

    stateRef.current = submission.transition.state;
    setChatState(submission.transition.state);
    setCustomInput("");
    setCustomError(null);
    copyTokenRef.current += 1;
    setCopyStatus("idle");

    if (submission.transition.effect.kind === "generate") {
      void requestDeliverable(submission.transition.effect.payload);
    }
  };

  const handleCloseCustomInput = () => {
    const next = closeCustomInput(stateRef.current);
    stateRef.current = next;
    setChatState(next);
    setCustomInput("");
    setCustomError(null);
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightRef.current = false;
    copyTokenRef.current += 1;
    const initial = createInitialChatState(roles);
    stateRef.current = initial;
    setChatState(initial);
    setCustomInput("");
    setCustomError(null);
    setCopyStatus("idle");
  };

  return (
    <div className="flex h-dvh flex-col overflow-x-clip bg-stone-50 text-stone-900">
      <header className="shrink-0 border-b border-stone-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 py-2.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:gap-3 sm:py-3 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white sm:h-9 sm:w-9 sm:text-sm"
            >
              た
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-stone-900 sm:text-base">
                レンタルたっちゃん
              </h1>
              <p className="truncate text-xs font-medium text-emerald-700">
                {statusBadgeText}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {showResetButton && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:px-3.5"
              >
                最初から
              </button>
            )}
          </div>
        </div>
      </header>

      <ChatMessageList
        messages={chatState.messages}
        isGenerating={chatState.step === "generating"}
        generatingText={generatingText}
      />

      {chatState.step === "error" && chatState.lastError.length > 0 && (
        <div role="alert" className="sr-only">
          {chatState.lastError.join(" ")}
        </div>
      )}

      <QuickReplyDock
        step={chatState.step}
        options={quickReplies}
        intakeProgress={intakeProgress}
        canGoBack={canGoBack}
        customInputConfig={customInputConfig}
        isCustomInputOpen={chatState.isCustomInputOpen}
        customInputValue={customInput}
        customInputError={customError}
        copyStatus={copyStatus}
        onSelectOption={handleSelectOption}
        onGoBack={handleGoBack}
        onCustomInputChange={(value) => {
          setCustomInput(value);
          if (customError !== null) {
            setCustomError(null);
          }
        }}
        onCustomInputSubmit={handleCustomInputSubmit}
        onCloseCustomInput={handleCloseCustomInput}
      />
    </div>
  );
}

export default App;
