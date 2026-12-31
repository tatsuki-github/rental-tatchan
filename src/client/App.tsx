import {
  type FormEvent,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  type AutomationEngineerResponse,
  isAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import {
  DEFAULT_SUBSCRIPTION_SUMMARY,
  type SubscriptionSummaryDto,
  isAiUsageSummary,
  isSubscriptionSummaryDto,
} from "../shared/billing.ts";
import type { DirectRequestPrefill } from "../shared/direct-request.ts";
import {
  type DirectTicketPrefill,
  MAX_TICKET_SUMMARY_LENGTH,
  roleIdToTicketTopic,
} from "../shared/direct-ticket.ts";
import {
  type AppliedPrinciple,
  isAppliedPrincipleArray,
} from "../shared/knowledge-context.ts";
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
  type ChatStep,
  type CopyStatus,
  type DeliverableChatMessage,
  type IntakeDepth,
  type QuickReplyOption,
  type ShiftGenerateEffect,
  applyQuickReply,
  buildRedoWithReasonTransition,
  buildUrlWithRole,
  canGoBackOneStep,
  closeCustomInput,
  completeGeneration,
  createInitialChatState,
  failGeneration,
  formatDeliverableAsText,
  getCustomInputConfig,
  getIntakeProgress,
  getIntakeQuestionCounts,
  getIntakeSummaryChips,
  getLatestDeliverable,
  getQuickReplies,
  goBackOneStep,
  jumpToIntakeStep,
  resolveInitialRoleFromSearch,
  restoreSavedDeliverable,
  setIntakeDepth,
  showSampleDeliverable,
  submitCustomInput,
} from "../shared/shift-chat.ts";
import {
  isGenerationMode,
  isNonEmptyString,
  isRecord,
} from "../shared/shift-common.ts";
import { buildSampleDeliverable } from "../shared/shift-samples.ts";
import {
  SHIFT_ROLES,
  type ShiftRole,
  type ShiftRoleId,
  findShiftRoleById,
} from "../shared/shifts.ts";
import {
  type ClientTelemetryEvent,
  type FeedbackReason,
  type ShareChannel,
  getLengthBucket,
} from "../shared/telemetry.ts";
import {
  type WhylyTutorResponse,
  isWhylyTutorPlan,
} from "../shared/whyly-tutor.ts";
import { downloadRunningPlanIcs } from "./calendar-download.ts";
import { ChatMessageList } from "./components/ChatMessageList.tsx";
import type { FeedbackUiState } from "./components/FeedbackBar.tsx";
import {
  BookOpenIcon,
  HistoryIcon,
  RotateCcwIcon,
} from "./components/Icons.tsx";
import { QuickReplyDock } from "./components/QuickReplyDock.tsx";
import { TatchanAvatar } from "./components/TatchanAvatar.tsx";

const AdminTicketsView = lazy(() =>
  import("./components/AdminTicketsView.tsx").then((m) => ({
    default: m.AdminTicketsView,
  })),
);
const CheckoutSuccessView = lazy(() =>
  import("./components/CheckoutSuccessView.tsx").then((m) => ({
    default: m.CheckoutSuccessView,
  })),
);
const DirectChatView = lazy(() =>
  import("./components/DirectChatView.tsx").then((m) => ({
    default: m.DirectChatView,
  })),
);
const DirectRequestView = lazy(() =>
  import("./components/DirectRequestView.tsx").then((m) => ({
    default: m.DirectRequestView,
  })),
);
const HistoryDrawer = lazy(() =>
  import("./components/HistoryDrawer.tsx").then((m) => ({
    default: m.HistoryDrawer,
  })),
);
const LegalPageView = lazy(() =>
  import("./components/LegalPageView.tsx").then((m) => ({
    default: m.LegalPageView,
  })),
);
const PricingView = lazy(() =>
  import("./components/PricingView.tsx").then((m) => ({
    default: m.PricingView,
  })),
);
const TatchanGuideModal = lazy(() =>
  import("./components/TatchanGuideModal.tsx").then((m) => ({
    default: m.TatchanGuideModal,
  })),
);
const TipSuccessView = lazy(() =>
  import("./components/TipSuccessView.tsx").then((m) => ({
    default: m.TipSuccessView,
  })),
);
const TipView = lazy(() =>
  import("./components/TipView.tsx").then((m) => ({
    default: m.TipView,
  })),
);
import {
  type SavedHistoryEntry,
  appendHistoryEntry,
  clearHistoryEntries,
  createSavedHistoryEntry,
  loadLocalHistoryState,
  persistHistoryEnabled,
  removeHistoryEntry,
  toDeliverableFromHistory,
} from "./history-storage.ts";
import {
  type AppRoute,
  resolveAppRouteFromPathname,
  syncRouteMetadata,
} from "./router.ts";
import { getShiftTheme } from "./shift-theme.ts";
import { createSessionId, sendTelemetryEvent } from "./telemetry.ts";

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

function parseAppliedPrinciples(
  raw: unknown,
): readonly AppliedPrinciple[] | undefined {
  if (!isAppliedPrincipleArray(raw) || raw.length === 0) {
    return undefined;
  }
  return raw.map((item) => ({
    id: item.id,
    kind: item.kind,
    content: item.content.trim(),
  }));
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
  const appliedPrinciples = parseAppliedPrinciples(value.appliedPrinciples);
  const aiUsage = isAiUsageSummary(value.aiUsage) ? value.aiUsage : undefined;
  return {
    plan: value.plan,
    mode: value.mode,
    generatedAt: value.generatedAt,
    ...(appliedPrinciples !== undefined ? { appliedPrinciples } : {}),
    ...(value.quotaExceeded === true ? { quotaExceeded: true } : {}),
    ...(aiUsage !== undefined ? { aiUsage } : {}),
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
  const appliedPrinciples = parseAppliedPrinciples(value.appliedPrinciples);
  const aiUsage = isAiUsageSummary(value.aiUsage) ? value.aiUsage : undefined;
  return {
    plan: value.plan,
    mode: value.mode,
    generatedAt: value.generatedAt,
    ...(appliedPrinciples !== undefined ? { appliedPrinciples } : {}),
    ...(value.quotaExceeded === true ? { quotaExceeded: true } : {}),
    ...(aiUsage !== undefined ? { aiUsage } : {}),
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
  const appliedPrinciples = parseAppliedPrinciples(value.appliedPrinciples);
  const aiUsage = isAiUsageSummary(value.aiUsage) ? value.aiUsage : undefined;
  return {
    blueprint: value.blueprint,
    mode: value.mode,
    generatedAt: value.generatedAt,
    ...(appliedPrinciples !== undefined ? { appliedPrinciples } : {}),
    ...(value.quotaExceeded === true ? { quotaExceeded: true } : {}),
    ...(aiUsage !== undefined ? { aiUsage } : {}),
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
  const appliedPrinciples = parseAppliedPrinciples(value.appliedPrinciples);
  const aiUsage = isAiUsageSummary(value.aiUsage) ? value.aiUsage : undefined;
  return {
    note: enforceSafetyNotice(value.note, request),
    mode: value.mode,
    generatedAt: value.generatedAt,
    ...(appliedPrinciples !== undefined ? { appliedPrinciples } : {}),
    ...(value.quotaExceeded === true ? { quotaExceeded: true } : {}),
    ...(aiUsage !== undefined ? { aiUsage } : {}),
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
  readonly onTrackEvent?: (event: ClientTelemetryEvent) => void;
}

function syncRoleQueryParam(roleId: ShiftRoleId | null): void {
  if (typeof window === "undefined") {
    return;
  }
  const nextUrl = buildUrlWithRole(
    window.location.pathname,
    window.location.search,
    window.location.hash,
    roleId,
  );
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl !== currentUrl) {
    try {
      window.history.replaceState(window.history.state, "", nextUrl);
    } catch {
      // Ignore sandboxed/opaque origin history errors safely.
    }
  }
}

export function App({
  roles = SHIFT_ROLES,
  onTrackEvent = sendTelemetryEvent,
}: AppProps) {
  const [chatState, setChatState] = useState(() => {
    const initialRoute =
      typeof window !== "undefined"
        ? resolveAppRouteFromPathname(window.location.pathname)
        : "/";
    const initialRoleId =
      typeof window !== "undefined" && initialRoute === "/"
        ? resolveInitialRoleFromSearch(window.location.search, roles)
        : null;
    return createInitialChatState(roles, initialRoleId);
  });
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined"
      ? resolveAppRouteFromPathname(window.location.pathname)
      : "/",
  );
  const [requestPrefill, setRequestPrefill] =
    useState<DirectRequestPrefill | null>(null);
  const [directTicketPrefill, setDirectTicketPrefill] =
    useState<DirectTicketPrefill | null>(null);
  const [tipRoleId, setTipRoleId] = useState<ShiftRoleId | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionSummaryDto>(
    DEFAULT_SUBSCRIPTION_SUMMARY,
  );
  const [customInput, setCustomInput] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [copyFailedTarget, setCopyFailedTarget] = useState<{
    readonly id: string;
    readonly source: "card" | "dock";
  } | null>(null);
  const [feedbackByMessageId, setFeedbackByMessageId] = useState<
    Readonly<Record<string, FeedbackUiState>>
  >({});
  const [historyState, setHistoryState] = useState(() =>
    loadLocalHistoryState(),
  );
  const [historyStorageError, setHistoryStorageError] = useState<string | null>(
    null,
  );
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [printingMessageId, setPrintingMessageId] = useState<string | null>(
    null,
  );

  const stateRef = useRef(chatState);
  stateRef.current = chatState;
  const historyStateRef = useRef(historyState);
  historyStateRef.current = historyState;
  const historyButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasHistoryOpenRef = useRef(false);
  const guideButtonRef = useRef<HTMLButtonElement | null>(null);
  const guideReturnFocusRef = useRef<HTMLElement | null>(null);
  const wasGuideOpenRef = useRef(false);
  const suppressGuideFocusReturnRef = useRef(false);
  const closedPrintDetailsRef = useRef<HTMLDetailsElement[]>([]);
  const feedbackRef = useRef(feedbackByMessageId);
  feedbackRef.current = feedbackByMessageId;
  const sessionIdRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const copyTokenRef = useRef(0);
  const isMountedRef = useRef(true);
  const requestPrefillRef = useRef(requestPrefill);
  requestPrefillRef.current = requestPrefill;
  const tipRoleIdRef = useRef(tipRoleId);
  tipRoleIdRef.current = tipRoleId;
  const lastTrackedRouteRef = useRef<AppRoute | null>(null);

  const getSessionId = useCallback(() => {
    if (sessionIdRef.current === null) {
      sessionIdRef.current = createSessionId();
    }
    return sessionIdRef.current;
  }, []);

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

  useEffect(() => {
    const restorePrintDetails = (updateState: boolean) => {
      for (const el of closedPrintDetailsRef.current) {
        el.open = false;
      }
      closedPrintDetailsRef.current = [];
      if (updateState && isMountedRef.current) {
        setPrintingMessageId(null);
      }
    };
    const handleAfterPrint = () => restorePrintDetails(true);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("afterprint", handleAfterPrint);
      restorePrintDetails(false);
    };
  }, []);

  useEffect(() => {
    if (wasHistoryOpenRef.current && !isHistoryOpen) {
      historyButtonRef.current?.focus();
    }
    wasHistoryOpenRef.current = isHistoryOpen;
  }, [isHistoryOpen]);

  useEffect(() => {
    if (wasGuideOpenRef.current && !isGuideOpen) {
      if (suppressGuideFocusReturnRef.current) {
        suppressGuideFocusReturnRef.current = false;
      } else {
        const target = guideReturnFocusRef.current?.isConnected
          ? guideReturnFocusRef.current
          : guideButtonRef.current;
        target?.focus();
      }
      guideReturnFocusRef.current = null;
    }
    wasGuideOpenRef.current = isGuideOpen;
  }, [isGuideOpen]);

  const handleOpenGuide = (trigger?: HTMLElement | null) => {
    suppressGuideFocusReturnRef.current = false;
    guideReturnFocusRef.current =
      trigger ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : guideButtonRef.current);
    setIsGuideOpen(true);
  };

  const handleCloseGuide = () => {
    setIsGuideOpen(false);
  };

  const navigateTo = useCallback((route: AppRoute) => {
    suppressGuideFocusReturnRef.current = true;
    setIsGuideOpen(false);
    if (route !== "/request") {
      setRequestPrefill(null);
    }
    if (route !== "/direct") {
      setDirectTicketPrefill(null);
    }
    if (route !== "/tip") {
      setTipRoleId(null);
    }
    setCurrentRoute(route);
    if (typeof window !== "undefined") {
      const nextUrl =
        route === "/" &&
        stateRef.current.step !== "select_role" &&
        stateRef.current.selectedRoleId !== null
          ? buildUrlWithRole("/", "", "", stateRef.current.selectedRoleId)
          : route;
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (nextUrl !== currentUrl) {
        try {
          window.history.pushState(window.history.state, "", nextUrl);
        } catch {
          // Ignore sandboxed/opaque origin history errors safely.
        }
      }
    }
  }, []);

  const refreshSubscription = useCallback(async () => {
    try {
      const res = await fetch("/api/stripe/subscription", {
        cache: "no-store",
      });
      if (!res.ok) {
        return;
      }
      const raw = (await res.json()) as unknown;
      if (isSubscriptionSummaryDto(raw) && isMountedRef.current) {
        setSubscription(raw);
      }
    } catch {
      // Keep default free summary silently when offline or unconfigured.
    }
  }, []);

  useEffect(() => {
    if (currentRoute === "/pricing") {
      void refreshSubscription();
    }
  }, [currentRoute, refreshSubscription]);

  useEffect(() => {
    if (lastTrackedRouteRef.current === currentRoute) {
      return;
    }
    lastTrackedRouteRef.current = currentRoute;
    if (currentRoute === "/pricing") {
      onTrackEvent({
        schemaVersion: 1,
        event: "pricing_viewed",
        sessionId: getSessionId(),
      });
    } else if (currentRoute === "/request") {
      onTrackEvent({
        schemaVersion: 1,
        event: "request_page_viewed",
        sessionId: getSessionId(),
        roleId: requestPrefillRef.current?.roleId ?? null,
      });
    } else if (currentRoute === "/tip") {
      onTrackEvent({
        schemaVersion: 1,
        event: "tip_page_viewed",
        sessionId: getSessionId(),
        roleId: tipRoleIdRef.current,
      });
    }
  }, [currentRoute, getSessionId, onTrackEvent]);

  const handleTrackShare = useCallback(
    (roleId: ShiftRoleId, channel: ShareChannel) => {
      onTrackEvent({
        schemaVersion: 1,
        event: "share_clicked",
        sessionId: getSessionId(),
        roleId,
        channel,
      });
    },
    [getSessionId, onTrackEvent],
  );

  const handleTrackPricingAction = useCallback(
    (
      event:
        | "checkout_clicked"
        | "portal_clicked"
        | "sync_code_issued"
        | "sync_code_restored",
    ) => {
      onTrackEvent({
        schemaVersion: 1,
        event,
        sessionId: getSessionId(),
      });
    },
    [getSessionId, onTrackEvent],
  );

  const handleTrackRequestSubmitted = useCallback(
    (roleId: ShiftRoleId | null) => {
      onTrackEvent({
        schemaVersion: 1,
        event: "request_submitted",
        sessionId: getSessionId(),
        roleId,
      });
    },
    [getSessionId, onTrackEvent],
  );

  const handleTrackTipCheckout = useCallback(
    (amountJpy: number) => {
      onTrackEvent({
        schemaVersion: 1,
        event: "tip_checkout_clicked",
        sessionId: getSessionId(),
        roleId: tipRoleIdRef.current,
        amountJpy,
      });
    },
    [getSessionId, onTrackEvent],
  );

  const handleOpenTipFromDeliverable = useCallback((roleId: ShiftRoleId) => {
    setTipRoleId(roleId);
    setCurrentRoute("/tip");
    if (typeof window !== "undefined") {
      try {
        window.history.pushState(window.history.state, "", "/tip");
      } catch {
        // Ignore sandboxed/opaque origin history errors safely.
      }
    }
  }, []);

  useEffect(() => {
    syncRouteMetadata(currentRoute);
  }, [currentRoute]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const handlePopState = () => {
      suppressGuideFocusReturnRef.current = true;
      setIsGuideOpen(false);
      setIsHistoryOpen(false);
      const nextRoute = resolveAppRouteFromPathname(window.location.pathname);
      if (nextRoute !== "/request") {
        setRequestPrefill(null);
      }
      if (nextRoute !== "/direct") {
        setDirectTicketPrefill(null);
      }
      setCurrentRoute(nextRoute);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (currentRoute !== "/") {
      return;
    }
    syncRoleQueryParam(
      chatState.step === "select_role" ? null : chatState.selectedRoleId,
    );
  }, [currentRoute, chatState.step, chatState.selectedRoleId]);

  const handleRequestDirectFromDeliverable = (
    message: DeliverableChatMessage,
  ) => {
    const summaryText = Array.from(formatDeliverableAsText(message.deliverable))
      .slice(0, MAX_TICKET_SUMMARY_LENGTH)
      .join("");
    setDirectTicketPrefill({
      roleId: message.deliverable.roleId,
      topic: roleIdToTicketTopic(message.deliverable.roleId),
      summary: summaryText,
    });
    navigateTo("/direct");
  };

  const handleExportCalendar = (message: DeliverableChatMessage) => {
    if (message.deliverable.roleId !== "running-coach") {
      return;
    }
    downloadRunningPlanIcs(message.deliverable.response.plan);
  };

  const handleCloseHistory = () => {
    setIsHistoryOpen(false);
  };

  const handleToggleHistoryEnabled = (nextEnabled: boolean) => {
    const persisted = persistHistoryEnabled(nextEnabled);
    setHistoryStorageError(
      persisted
        ? null
        : "この端末のブラウザに保存できませんでした。シークレットモードや空き容量をご確認ください。",
    );
    const nextState = { ...historyStateRef.current, enabled: nextEnabled };
    historyStateRef.current = nextState;
    setHistoryState(nextState);
  };

  const handleOpenHistoryEntry = (entry: SavedHistoryEntry) => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightRef.current = false;
    copyTokenRef.current += 1;
    const deliverable = toDeliverableFromHistory(entry);
    const next = restoreSavedDeliverable(stateRef.current, deliverable);
    stateRef.current = next;
    setChatState(next);
    setCustomInput("");
    setCustomError(null);
    setCopiedMessageId(null);
    setCopyFailedTarget(null);
    setIsHistoryOpen(false);
  };

  const handleRemoveHistoryEntry = (id: string) => {
    const result = removeHistoryEntry(historyStateRef.current.entries, id);
    setHistoryStorageError(
      result.persisted ? null : "端末の履歴削除を保存できませんでした。",
    );
    const nextState = { ...historyStateRef.current, entries: result.entries };
    historyStateRef.current = nextState;
    setHistoryState(nextState);
  };

  const handleClearHistory = () => {
    const result = clearHistoryEntries();
    setHistoryStorageError(
      result.persisted ? null : "端末の履歴削除を保存できませんでした。",
    );
    const nextState = { ...historyStateRef.current, entries: result.entries };
    historyStateRef.current = nextState;
    setHistoryState(nextState);
  };

  const handlePrintDeliverable = (message: DeliverableChatMessage) => {
    if (typeof window === "undefined" || typeof window.print !== "function") {
      return;
    }
    // Restore any previously expanded <details> before starting a new print cycle.
    for (const el of closedPrintDetailsRef.current) {
      el.open = false;
    }
    closedPrintDetailsRef.current = [];
    // Commit single-card target synchronously before expanding <details> and invoking print (preserves user activation).
    flushSync(() => {
      setPrintingMessageId(message.id);
    });
    const target = document.querySelector('[data-print-target="true"]');
    const closed: HTMLDetailsElement[] = [];
    if (target) {
      for (const el of target.querySelectorAll("details")) {
        if (!el.open) {
          el.open = true;
          closed.push(el);
        }
      }
    }
    closedPrintDetailsRef.current = closed;
    try {
      window.print();
    } catch {
      for (const el of closedPrintDetailsRef.current) {
        el.open = false;
      }
      closedPrintDetailsRef.current = [];
      setPrintingMessageId(null);
    }
  };

  const selectedRole = findShiftRoleById(roles, chatState.selectedRoleId);
  const theme = getShiftTheme(chatState.selectedRoleId);
  const intakeProgress = getIntakeProgress(
    chatState.step,
    chatState.intakeDepth,
  );
  const intakeQuestionCounts = getIntakeQuestionCounts(
    chatState.selectedRoleId,
  );
  const summaryChips = getIntakeSummaryChips(chatState);
  const canGoBack = canGoBackOneStep(chatState.step, chatState.intakeDepth);
  const customInputConfig = getCustomInputConfig(chatState.step);
  const latestDeliverable = getLatestDeliverable(chatState.messages);
  const latestDeliverableId = latestDeliverable?.id ?? null;
  const dockCopyStatus: CopyStatus =
    latestDeliverableId !== null && copiedMessageId === latestDeliverableId
      ? "copied"
      : latestDeliverableId !== null &&
          copyFailedTarget?.id === latestDeliverableId &&
          copyFailedTarget.source === "dock"
        ? "failed"
        : "idle";
  const quickReplies = getQuickReplies(chatState, roles, dockCopyStatus);
  const showResetButton =
    chatState.step !== "select_role" ||
    chatState.messages.some(
      (message) => message.sender === "user" || message.kind === "deliverable",
    );

  const shortSelectedRoleTitle = selectedRole?.title.replace(
    "のたっちゃん",
    "",
  );
  const statusBadgeText =
    selectedRole?.status === "available"
      ? `出勤中: ${shortSelectedRoleTitle}`
      : selectedRole?.status === "coming_soon"
        ? `準備中: ${shortSelectedRoleTitle}`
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
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": getSessionId(),
        },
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
            "回答をうまく受け取れませんでした。少し時間をおいてお試しください。",
          ]),
        );
        return;
      }

      setChatState((prev) => completeGeneration(prev, deliverable));
      if (deliverable.response.aiUsage !== undefined) {
        const usage = deliverable.response.aiUsage;
        setSubscription((prev) => ({
          ...prev,
          planTier: usage.planTier,
          dailyAiUsed: usage.used,
          dailyAiLimit: usage.limit,
        }));
      }
      if (historyStateRef.current.enabled) {
        const entry = createSavedHistoryEntry(deliverable, createSessionId());
        if (entry !== null) {
          const result = appendHistoryEntry(
            historyStateRef.current.entries,
            entry,
          );
          setHistoryStorageError(
            result.persisted
              ? null
              : "履歴をこの端末に保存できませんでした（空き容量不足や保存を制限する設定をご確認ください）。",
          );
          const nextState = {
            ...historyStateRef.current,
            entries: result.entries,
          };
          historyStateRef.current = nextState;
          setHistoryState(nextState);
        }
      }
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

  const handleCopyDeliverable = async (
    target?: DeliverableChatMessage,
    source: "card" | "dock" = "dock",
  ) => {
    const resolved = target ?? getLatestDeliverable(stateRef.current.messages);
    if (!resolved) {
      return;
    }

    copyTokenRef.current += 1;
    const token = copyTokenRef.current;

    try {
      const text = formatDeliverableAsText(resolved.deliverable);
      await navigator.clipboard.writeText(text);
      if (isMountedRef.current && copyTokenRef.current === token) {
        setCopiedMessageId(resolved.id);
        setCopyFailedTarget(null);
        onTrackEvent({
          schemaVersion: 1,
          event: "deliverable_copied",
          sessionId: getSessionId(),
          roleId: resolved.deliverable.roleId,
          mode: resolved.deliverable.response.mode,
          responseId: resolved.id,
        });
      }
    } catch {
      if (isMountedRef.current && copyTokenRef.current === token) {
        setCopiedMessageId(null);
        setCopyFailedTarget({ id: resolved.id, source });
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
      setCopiedMessageId(null);
      setCopyFailedTarget(null);
    }

    const transition = applyQuickReply(current, option, roles);
    const didTransition = transition.state !== current;
    stateRef.current = transition.state;
    setChatState(transition.state);
    setCustomInput("");
    setCustomError(null);

    if (option.kind === "select_role" && didTransition) {
      onTrackEvent({
        schemaVersion: 1,
        event: "role_selected",
        sessionId: getSessionId(),
        roleId: option.roleId,
      });
    } else if (
      option.kind === "open_custom_input" &&
      didTransition &&
      !current.isCustomInputOpen &&
      current.selectedRoleId !== null
    ) {
      onTrackEvent({
        schemaVersion: 1,
        event: "custom_input_opened",
        sessionId: getSessionId(),
        roleId: current.selectedRoleId,
        step: current.step,
      });
    } else if (
      (option.kind === "adjust_deliverable" ||
        option.kind === "followup_deliverable") &&
      didTransition &&
      transition.effect.kind !== "none" &&
      current.selectedRoleId !== null
    ) {
      onTrackEvent({
        schemaVersion: 1,
        event: "deliverable_adjusted",
        sessionId: getSessionId(),
        roleId: current.selectedRoleId,
      });
    } else if (
      option.kind === "restart_role" &&
      didTransition &&
      current.selectedRoleId !== null
    ) {
      onTrackEvent({
        schemaVersion: 1,
        event: "role_restarted",
        sessionId: getSessionId(),
        roleId: current.selectedRoleId,
      });
    }

    if (transition.effect.kind === "generate") {
      void requestDeliverable(transition.effect.payload);
    } else if (transition.effect.kind === "preview_sample") {
      handlePreviewSample(transition.effect.roleId);
    } else if (transition.effect.kind === "copy_deliverable") {
      void handleCopyDeliverable();
    }
  };

  const handleSelectRoleFromWelcome = (roleId: ShiftRoleId, title: string) => {
    handleSelectOption({
      kind: "select_role",
      roleId,
      label: title,
    });
  };

  const handlePreviewSample = (roleId: ShiftRoleId = "running-coach") => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightRef.current = false;
    copyTokenRef.current += 1;
    const sample = buildSampleDeliverable(roleId);
    const next = showSampleDeliverable(stateRef.current, sample);
    stateRef.current = next;
    setChatState(next);
    setCustomInput("");
    setCustomError(null);
    setCopiedMessageId(null);
    setCopyFailedTarget(null);
    onTrackEvent({
      schemaVersion: 1,
      event: "sample_previewed",
      sessionId: getSessionId(),
      roleId,
    });
  };

  const handleJumpToStep = (targetStep: ChatStep) => {
    const prev = stateRef.current;
    const next = jumpToIntakeStep(prev, targetStep);
    if (next === prev) {
      return;
    }
    stateRef.current = next;
    setChatState(next);
    setCustomInput("");
    setCustomError(null);
    copyTokenRef.current += 1;
    setCopiedMessageId(null);
    setCopyFailedTarget(null);
    if (prev.selectedRoleId !== null) {
      onTrackEvent({
        schemaVersion: 1,
        event: "step_back",
        sessionId: getSessionId(),
        roleId: prev.selectedRoleId,
        step: prev.step,
      });
    }
  };

  const handleChangeIntakeDepth = (depth: IntakeDepth) => {
    const prev = stateRef.current;
    const next = setIntakeDepth(prev, depth);
    if (next === prev) {
      return;
    }
    stateRef.current = next;
    setChatState(next);
    setCustomInput("");
    setCustomError(null);
    if (prev.selectedRoleId !== null) {
      onTrackEvent({
        schemaVersion: 1,
        event: "intake_depth_changed",
        sessionId: getSessionId(),
        roleId: prev.selectedRoleId,
        depth,
      });
    }
  };

  const handleGoBack = () => {
    const prev = stateRef.current;
    const next = goBackOneStep(prev);
    stateRef.current = next;
    setChatState(next);
    setCustomInput("");
    setCustomError(null);
    copyTokenRef.current += 1;
    setCopiedMessageId(null);
    setCopyFailedTarget(null);

    if (next !== prev && prev.selectedRoleId !== null) {
      onTrackEvent({
        schemaVersion: 1,
        event: "step_back",
        sessionId: getSessionId(),
        roleId: prev.selectedRoleId,
        step: prev.step,
      });
    }
  };

  const handleCustomInputSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const prev = stateRef.current;
    const trimmedLength = customInput.trim().length;
    const submission = submitCustomInput(prev, customInput);
    if (!submission.ok) {
      setCustomError(submission.error);
      return;
    }

    stateRef.current = submission.transition.state;
    setChatState(submission.transition.state);
    setCustomInput("");
    setCustomError(null);
    copyTokenRef.current += 1;
    setCopiedMessageId(null);
    setCopyFailedTarget(null);

    if (prev.selectedRoleId !== null) {
      onTrackEvent({
        schemaVersion: 1,
        event: "custom_input_submitted",
        sessionId: getSessionId(),
        roleId: prev.selectedRoleId,
        step: prev.step,
        lengthBucket: getLengthBucket(trimmedLength),
      });
    }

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

  const handleRateHelpful = (message: DeliverableChatMessage) => {
    if (feedbackRef.current[message.id]?.kind === "submitted") {
      return;
    }
    const next: Readonly<Record<string, FeedbackUiState>> = {
      ...feedbackRef.current,
      [message.id]: { kind: "submitted", rating: "helpful" },
    };
    feedbackRef.current = next;
    setFeedbackByMessageId(next);
    onTrackEvent({
      schemaVersion: 1,
      event: "feedback_submitted",
      sessionId: getSessionId(),
      roleId: message.deliverable.roleId,
      mode: message.deliverable.response.mode,
      rating: "helpful",
      responseId: message.id,
    });
  };

  const handleOpenFeedbackReasons = (messageId: string) => {
    if (feedbackRef.current[messageId]?.kind === "submitted") {
      return;
    }
    const next: Readonly<Record<string, FeedbackUiState>> = {
      ...feedbackRef.current,
      [messageId]: { kind: "picking_reason" },
    };
    feedbackRef.current = next;
    setFeedbackByMessageId(next);
  };

  const handleCancelFeedbackReasons = (messageId: string) => {
    if (feedbackRef.current[messageId]?.kind !== "picking_reason") {
      return;
    }
    const next: Readonly<Record<string, FeedbackUiState>> = {
      ...feedbackRef.current,
      [messageId]: { kind: "idle" },
    };
    feedbackRef.current = next;
    setFeedbackByMessageId(next);
  };

  const handleSubmitFeedbackReason = (
    message: DeliverableChatMessage,
    reason?: FeedbackReason,
  ) => {
    if (feedbackRef.current[message.id]?.kind === "submitted") {
      return;
    }
    const next: Readonly<Record<string, FeedbackUiState>> = {
      ...feedbackRef.current,
      [message.id]: {
        kind: "submitted",
        rating: "needs_work",
        ...(reason !== undefined ? { reason } : {}),
      },
    };
    feedbackRef.current = next;
    setFeedbackByMessageId(next);
    onTrackEvent({
      schemaVersion: 1,
      event: "feedback_submitted",
      sessionId: getSessionId(),
      roleId: message.deliverable.roleId,
      mode: message.deliverable.response.mode,
      rating: "needs_work",
      ...(reason !== undefined ? { reason } : {}),
      responseId: message.id,
    });
  };

  const handleRegenerateWithReason = (
    message: DeliverableChatMessage,
    reason: FeedbackReason,
  ) => {
    const current = stateRef.current;
    const transition = buildRedoWithReasonTransition(
      current,
      message.deliverable,
      reason,
    );
    if (!transition) {
      return;
    }
    copyTokenRef.current += 1;
    setCopiedMessageId(null);
    setCopyFailedTarget(null);
    stateRef.current = transition.state;
    setChatState(transition.state);
    setCustomInput("");
    setCustomError(null);
    onTrackEvent({
      schemaVersion: 1,
      event: "deliverable_adjusted",
      sessionId: getSessionId(),
      roleId: message.deliverable.roleId,
    });
    if (transition.effect.kind === "generate") {
      void requestDeliverable(transition.effect.payload);
    }
  };

  const handleReset = () => {
    const prev = stateRef.current;
    if (
      prev.step !== "select_role" ||
      prev.messages.some(
        (message) =>
          message.sender === "user" || message.kind === "deliverable",
      )
    ) {
      onTrackEvent({
        schemaVersion: 1,
        event: "session_reset",
        sessionId: getSessionId(),
        roleId: prev.selectedRoleId,
        step: prev.step,
      });
    }
    sessionIdRef.current = createSessionId();
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightRef.current = false;
    copyTokenRef.current += 1;
    const initial = createInitialChatState(roles);
    stateRef.current = initial;
    setChatState(initial);
    setCustomInput("");
    setCustomError(null);
    setCopiedMessageId(null);
    setCopyFailedTarget(null);
    feedbackRef.current = {};
    setFeedbackByMessageId({});
  };

  return (
    // Clip both axes and anchor sr-only children on the 100dvh shell so nothing triggers an outer page scrollbar.
    <div
      data-print-mode={printingMessageId !== null ? "single" : undefined}
      className="app-backdrop relative flex h-dvh flex-col overflow-hidden text-slate-900"
    >
      <header className="shrink-0 border-b border-slate-200/80 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 py-2.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:gap-3 sm:py-3 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <TatchanAvatar roleId={chatState.selectedRoleId} size="md" />
            <div className="min-w-0">
              <h1 className="heading-tight truncate text-sm font-bold text-slate-900 sm:text-base">
                レンタルたっちゃん
              </h1>
              <p
                className={`truncate text-xs font-medium ${
                  selectedRole?.status === "coming_soon"
                    ? "text-amber-800"
                    : theme.accentBadgeText
                }`}
              >
                {statusBadgeText}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              ref={guideButtonRef}
              type="button"
              onClick={(event) => handleOpenGuide(event.currentTarget)}
              aria-haspopup="dialog"
              aria-expanded={isGuideOpen}
              aria-label="たっちゃんのトリセツ"
              className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline} sm:gap-1.5 sm:px-3.5`}
            >
              <BookOpenIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">トリセツ</span>
            </button>
            <button
              ref={historyButtonRef}
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isHistoryOpen}
              className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline} sm:gap-1.5 sm:px-3.5`}
            >
              <HistoryIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="sr-only sm:not-sr-only">履歴</span>
              {historyState.entries.length > 0 && (
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700">
                  {historyState.entries.length}
                </span>
              )}
            </button>
            {showResetButton && currentRoute === "/" && (
              <button
                type="button"
                onClick={handleReset}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline} sm:gap-1.5 sm:px-3.5`}
              >
                <RotateCcwIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="sr-only sm:not-sr-only">最初から</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {currentRoute === "/" ? (
        <>
          <ChatMessageList
            messages={chatState.messages}
            step={chatState.step}
            roles={roles}
            selectedRoleId={chatState.selectedRoleId}
            isGenerating={chatState.step === "generating"}
            copiedMessageId={copiedMessageId}
            copyFailedMessageId={
              copyFailedTarget?.source === "card" ? copyFailedTarget.id : null
            }
            printingMessageId={printingMessageId}
            onSelectRole={handleSelectRoleFromWelcome}
            onPreviewSample={() => handlePreviewSample("running-coach")}
            onOpenGuide={handleOpenGuide}
            onCopyDeliverable={(message) => {
              void handleCopyDeliverable(message, "card");
            }}
            onPrintDeliverable={handlePrintDeliverable}
            onExportCalendar={handleExportCalendar}
            onRequestDirect={handleRequestDirectFromDeliverable}
            onTrackShare={handleTrackShare}
            onOpenPricing={() => navigateTo("/pricing")}
            onOpenTip={handleOpenTipFromDeliverable}
            onNavigate={navigateTo}
            feedbackByMessageId={feedbackByMessageId}
            onRateHelpful={handleRateHelpful}
            onOpenFeedbackReasons={handleOpenFeedbackReasons}
            onCancelFeedbackReasons={handleCancelFeedbackReasons}
            onSubmitFeedbackReason={handleSubmitFeedbackReason}
            onRegenerateWithReason={handleRegenerateWithReason}
          />

          {chatState.step === "error" && chatState.lastError.length > 0 && (
            <div role="alert" className="sr-only">
              {chatState.lastError.join(" ")}
            </div>
          )}

          <QuickReplyDock
            step={chatState.step}
            selectedRoleId={chatState.selectedRoleId}
            options={quickReplies}
            intakeProgress={intakeProgress}
            intakeDepth={chatState.intakeDepth}
            intakeQuestionCounts={intakeQuestionCounts}
            summaryChips={summaryChips}
            hasWelcomeGrid={roles.length > 0}
            canGoBack={canGoBack}
            customInputConfig={customInputConfig}
            isCustomInputOpen={chatState.isCustomInputOpen}
            customInputValue={customInput}
            customInputError={customError}
            copyStatus={dockCopyStatus}
            onSelectOption={handleSelectOption}
            onGoBack={handleGoBack}
            onChangeIntakeDepth={handleChangeIntakeDepth}
            onJumpToStep={handleJumpToStep}
            onCustomInputChange={(value) => {
              setCustomInput(value);
              if (customError !== null) {
                setCustomError(null);
              }
            }}
            onCustomInputSubmit={handleCustomInputSubmit}
            onCloseCustomInput={handleCloseCustomInput}
          />
        </>
      ) : (
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center p-6 text-sm font-medium text-slate-600">
              読み込み中...
            </div>
          }
        >
          {currentRoute === "/pricing" ? (
            <PricingView
              subscription={subscription}
              onRefreshSubscription={refreshSubscription}
              onTrackAction={handleTrackPricingAction}
              onNavigate={navigateTo}
            />
          ) : currentRoute === "/pricing/success" ? (
            <CheckoutSuccessView
              onSubscriptionUpdated={setSubscription}
              onNavigate={navigateTo}
            />
          ) : currentRoute === "/tip" ? (
            <TipView
              roleId={tipRoleId}
              onTrackCheckout={handleTrackTipCheckout}
              onNavigate={navigateTo}
            />
          ) : currentRoute === "/tip/success" ? (
            <TipSuccessView onNavigate={navigateTo} />
          ) : currentRoute === "/direct" ? (
            <DirectChatView
              prefill={directTicketPrefill}
              onClearPrefill={() => setDirectTicketPrefill(null)}
              onNavigate={navigateTo}
            />
          ) : currentRoute === "/admin" ? (
            <AdminTicketsView onNavigate={navigateTo} />
          ) : currentRoute === "/request" ? (
            <DirectRequestView
              prefill={requestPrefill}
              onClearPrefill={() => setRequestPrefill(null)}
              onRequestSubmitted={handleTrackRequestSubmitted}
              onNavigate={navigateTo}
            />
          ) : (
            <LegalPageView route={currentRoute} onNavigate={navigateTo} />
          )}
        </Suspense>
      )}

      {isHistoryOpen && (
        <Suspense fallback={null}>
          <HistoryDrawer
            isOpen={isHistoryOpen}
            enabled={historyState.enabled}
            entries={historyState.entries}
            roles={roles}
            storageError={historyStorageError}
            onClose={handleCloseHistory}
            onToggleEnabled={handleToggleHistoryEnabled}
            onOpenEntry={(entry) => {
              handleOpenHistoryEntry(entry);
              navigateTo("/");
            }}
            onStartFreshRole={(roleId) => {
              const role = findShiftRoleById(roles, roleId);
              setIsHistoryOpen(false);
              if (!role) {
                navigateTo("/");
                return;
              }
              abortControllerRef.current?.abort();
              abortControllerRef.current = null;
              inFlightRef.current = false;
              copyTokenRef.current += 1;
              const fresh = createInitialChatState(roles, role.id);
              stateRef.current = fresh;
              navigateTo("/");
              setChatState(fresh);
              setCustomInput("");
              setCustomError(null);
              setCopiedMessageId(null);
              setCopyFailedTarget(null);
              feedbackRef.current = {};
              setFeedbackByMessageId({});
              onTrackEvent({
                schemaVersion: 1,
                event: "role_selected",
                sessionId: getSessionId(),
                roleId: role.id,
              });
            }}
            onRemoveEntry={handleRemoveHistoryEntry}
            onClearAll={handleClearHistory}
          />
        </Suspense>
      )}

      {isGuideOpen && (
        <Suspense fallback={null}>
          <TatchanGuideModal
            isOpen={isGuideOpen}
            roles={roles}
            onClose={handleCloseGuide}
            onNavigate={navigateTo}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
