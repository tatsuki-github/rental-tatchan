import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  type CopyStatus,
  type QuickReplyOption,
  applyQuickReply,
  canGoBackOneStep,
  closeCustomInput,
  completeGeneration,
  createInitialChatState,
  failGeneration,
  getIntakeProgress,
  getLatestDeliveredPlan,
  getQuickReplies,
  goBackOneStep,
  submitCustomInput,
} from "../shared/running-coach-chat.ts";
import {
  type RunningCoachRequest,
  type RunningCoachResponse,
  formatPlanAsText,
  isRunningCoachPlan,
} from "../shared/running-coach.ts";
import {
  SHIFT_ROLES,
  type ShiftRole,
  findShiftRoleById,
} from "../shared/shifts.ts";
import { ChatMessageList } from "./components/ChatMessageList.tsx";
import { QuickReplyDock } from "./components/QuickReplyDock.tsx";

const DEFAULT_API_ERROR_MESSAGE =
  "メニューの作成に失敗しました。少し時間をおいてお試しください。";

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function extractApiErrorMessages(rawErr: unknown): readonly string[] {
  if (typeof rawErr !== "object" || rawErr === null) {
    return [DEFAULT_API_ERROR_MESSAGE];
  }
  const errorField = (rawErr as { readonly error?: unknown }).error;
  if (typeof errorField !== "object" || errorField === null) {
    return [DEFAULT_API_ERROR_MESSAGE];
  }
  const errObj = errorField as Record<string, unknown>;
  if (Array.isArray(errObj.details)) {
    const validDetails = Array.from(
      new Set(
        errObj.details.filter(isNonEmptyString).map((item) => item.trim()),
      ),
    );
    if (validDetails.length > 0) {
      return validDetails;
    }
  }
  if (isNonEmptyString(errObj.message)) {
    return [errObj.message.trim()];
  }
  return [DEFAULT_API_ERROR_MESSAGE];
}

function isRunningCoachResponse(value: unknown): value is RunningCoachResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (
    (record.mode !== "ai" && record.mode !== "rule_based") ||
    typeof record.generatedAt !== "string" ||
    !isRunningCoachPlan(record.plan)
  ) {
    return false;
  }
  const uniqueDays = new Set(record.plan.weeklyMenu.map((item) => item.day));
  return uniqueDays.size === record.plan.weeklyMenu.length;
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
  const quickReplies = getQuickReplies(chatState, roles, copyStatus);
  const showResetButton =
    chatState.step !== "select_role" || chatState.messages.length > 1;

  const statusBadgeText =
    selectedRole?.status === "available"
      ? `出勤中: ${selectedRole.title}`
      : selectedRole?.status === "coming_soon"
        ? `準備中: ${selectedRole.title}`
        : "待機中";

  const requestPlan = async (request: RunningCoachRequest) => {
    if (inFlightRef.current) {
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current?.abort();
    abortControllerRef.current = controller;
    inFlightRef.current = true;

    try {
      const res = await fetch("/api/shifts/running-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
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

      if (!isRunningCoachResponse(rawData)) {
        setChatState((prev) =>
          failGeneration(prev, [
            "メニューデータの受け取りに失敗しました。少し時間をおいてお試しください。",
          ]),
        );
        return;
      }

      setChatState((prev) => completeGeneration(prev, rawData));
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

  const handleCopyLatestPlan = async () => {
    const latestPlan = getLatestDeliveredPlan(stateRef.current.messages);
    if (!latestPlan) {
      return;
    }

    copyTokenRef.current += 1;
    const token = copyTokenRef.current;

    try {
      const text = formatPlanAsText(
        latestPlan.request,
        latestPlan.response.plan,
      );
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

    if (option.kind !== "copy_plan") {
      copyTokenRef.current += 1;
      setCopyStatus("idle");
    }

    const transition = applyQuickReply(current, option, roles);
    stateRef.current = transition.state;
    setChatState(transition.state);
    setCustomInput("");
    setCustomError(null);

    if (transition.effect.kind === "generate") {
      void requestPlan(transition.effect.request);
    } else if (transition.effect.kind === "copy_plan") {
      void handleCopyLatestPlan();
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
      void requestPlan(submission.transition.effect.request);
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
    <div className="flex h-dvh flex-col bg-stone-50 text-stone-900">
      <header className="shrink-0 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white"
            >
              た
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-stone-900">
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
                className="inline-flex min-h-11 items-center rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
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
