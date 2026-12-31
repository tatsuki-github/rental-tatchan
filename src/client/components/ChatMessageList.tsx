import { useCallback, useEffect, useRef, useState } from "react";
import { isHighDistressContext } from "../../shared/life-counselor.ts";
import type {
  ChatDeliverable,
  ChatMessage,
  ChatStep,
  DeliverableChatMessage,
} from "../../shared/shift-chat.ts";
import type { ShiftRole, ShiftRoleId } from "../../shared/shifts.ts";
import type { FeedbackReason, ShareChannel } from "../../shared/telemetry.ts";
import type { AppRoute } from "../router.ts";
import { getShiftTheme } from "../shift-theme.ts";
import { AppFooter } from "./AppFooter.tsx";
import { AutomationDeliverableCard } from "./AutomationDeliverableCard.tsx";
import { CrossShiftSuggestion } from "./CrossShiftSuggestion.tsx";
import { FeedbackBar, type FeedbackUiState } from "./FeedbackBar.tsx";
import { GeneratingSkeletonCard } from "./GeneratingSkeletonCard.tsx";
import { ArrowDownIcon } from "./Icons.tsx";
import { LifeCounselorDeliverableCard } from "./LifeCounselorDeliverableCard.tsx";
import { PlanDeliverableCard } from "./PlanDeliverableCard.tsx";
import { TatchanAvatar } from "./TatchanAvatar.tsx";
import { TutorDeliverableCard } from "./TutorDeliverableCard.tsx";
import { WelcomeShiftGrid } from "./WelcomeShiftGrid.tsx";

const IDLE_FEEDBACK: FeedbackUiState = { kind: "idle" };
const SCROLL_UP_THRESHOLD_PX = 160;

interface ChatMessageListProps {
  readonly messages: readonly ChatMessage[];
  readonly step: ChatStep;
  readonly roles: readonly ShiftRole[];
  readonly selectedRoleId: ShiftRoleId | null;
  readonly isGenerating: boolean;
  readonly copiedMessageId?: string | null;
  readonly copyFailedMessageId?: string | null;
  readonly printingMessageId?: string | null;
  readonly onSelectRole?: (roleId: ShiftRoleId, title: string) => void;
  readonly onPreviewSample?: () => void;
  readonly onOpenGuide?: (trigger: HTMLButtonElement) => void;
  readonly onCopyDeliverable?: (message: DeliverableChatMessage) => void;
  readonly onPrintDeliverable?: (message: DeliverableChatMessage) => void;
  readonly onExportCalendar?: (message: DeliverableChatMessage) => void;
  readonly onRequestDirect?: (message: DeliverableChatMessage) => void;
  readonly onTrackShare?: (roleId: ShiftRoleId, channel: ShareChannel) => void;
  readonly onOpenPricing?: () => void;
  readonly onOpenTip?: (roleId: ShiftRoleId) => void;
  readonly onNavigate?: (route: AppRoute) => void;
  readonly feedbackByMessageId?: Readonly<Record<string, FeedbackUiState>>;
  readonly onRateHelpful?: (message: DeliverableChatMessage) => void;
  readonly onOpenFeedbackReasons?: (messageId: string) => void;
  readonly onCancelFeedbackReasons?: (messageId: string) => void;
  readonly onSubmitFeedbackReason?: (
    message: DeliverableChatMessage,
    reason?: FeedbackReason,
  ) => void;
  readonly onRegenerateWithReason?: (
    message: DeliverableChatMessage,
    reason: FeedbackReason,
  ) => void;
}

function CoachAvatar({
  roleId,
}: {
  readonly roleId: ShiftRoleId | null;
}) {
  return <TatchanAvatar roleId={roleId} size="sm" />;
}

function renderDeliverable(
  deliverable: ChatDeliverable,
  isCopied: boolean,
  copyFailed: boolean,
  onCopy?: () => void,
  onPrint?: () => void,
  onExportCalendar?: () => void,
  onRequestDirect?: () => void,
  onTrackShare?: (channel: ShareChannel) => void,
  onOpenPricing?: () => void,
) {
  switch (deliverable.roleId) {
    case "running-coach":
      return (
        <PlanDeliverableCard
          response={deliverable.response}
          isSample={deliverable.isSample === true}
          isCopied={isCopied}
          copyFailed={copyFailed}
          onCopy={onCopy}
          onPrint={onPrint}
          onExportCalendar={onExportCalendar}
          onRequestDirect={onRequestDirect}
          onTrackShare={onTrackShare}
          onOpenPricing={onOpenPricing}
        />
      );
    case "whyly-tutor":
      return (
        <TutorDeliverableCard
          response={deliverable.response}
          isSample={deliverable.isSample === true}
          isCopied={isCopied}
          copyFailed={copyFailed}
          onCopy={onCopy}
          onPrint={onPrint}
          onRequestDirect={onRequestDirect}
          onTrackShare={onTrackShare}
          onOpenPricing={onOpenPricing}
        />
      );
    case "automation-engineer":
      return (
        <AutomationDeliverableCard
          response={deliverable.response}
          isSample={deliverable.isSample === true}
          isCopied={isCopied}
          copyFailed={copyFailed}
          onCopy={onCopy}
          onPrint={onPrint}
          onRequestDirect={onRequestDirect}
          onTrackShare={onTrackShare}
          onOpenPricing={onOpenPricing}
        />
      );
    case "life-counselor":
      return (
        <LifeCounselorDeliverableCard
          request={deliverable.request}
          response={deliverable.response}
          isSample={deliverable.isSample === true}
          isCopied={isCopied}
          copyFailed={copyFailed}
          onCopy={onCopy}
          onPrint={onPrint}
          onRequestDirect={onRequestDirect}
          onTrackShare={onTrackShare}
          onOpenPricing={onOpenPricing}
        />
      );
    default: {
      const exhaustiveCheck: never = deliverable;
      return exhaustiveCheck;
    }
  }
}

export function ChatMessageList({
  messages,
  step,
  roles,
  selectedRoleId,
  isGenerating,
  copiedMessageId = null,
  copyFailedMessageId = null,
  printingMessageId = null,
  onSelectRole,
  onPreviewSample,
  onOpenGuide,
  onCopyDeliverable,
  onPrintDeliverable,
  onExportCalendar,
  onRequestDirect,
  onTrackShare,
  onOpenPricing,
  onOpenTip,
  onNavigate,
  feedbackByMessageId,
  onRateHelpful,
  onOpenFeedbackReasons,
  onCancelFeedbackReasons,
  onSubmitFeedbackReason,
  onRegenerateWithReason,
}: ChatMessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const contentWrapperRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const latestDeliverableRef = useRef<HTMLDivElement | null>(null);
  const welcomeGridRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);
  const [isScrolledUp, setIsScrolledUp] = useState(false);

  const theme = getShiftTheme(selectedRoleId);
  const lastMessage = messages.at(-1);
  const lastMessageId = lastMessage?.id;
  const isLatestDeliverable =
    lastMessage?.kind === "deliverable" && !isGenerating;
  const showWelcomeGrid =
    step === "select_role" && roles.length > 0 && onSelectRole !== undefined;

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) {
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsScrolledUp(distanceFromBottom > SCROLL_UP_THRESHOLD_PX);
  }, []);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => {
      updateScrollState();
    });
    if (scrollContainerRef.current) {
      observer.observe(scrollContainerRef.current);
    }
    if (contentWrapperRef.current) {
      observer.observe(contentWrapperRef.current);
    }
    return () => observer.disconnect();
  }, [updateScrollState]);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    const behavior = prefersReducedMotion ? "auto" : "smooth";

    if (step === "select_role" && !isGenerating) {
      if (messages.length === 0) {
        scrollContainerRef.current?.scrollTo?.({ top: 0, behavior });
        setIsScrolledUp(false);
      } else {
        welcomeGridRef.current?.scrollIntoView?.({
          behavior,
          block: "start",
        });
        updateScrollState();
      }
      return;
    }

    if (lastMessageId === undefined && !isGenerating) {
      updateScrollState();
      return;
    }

    if (isLatestDeliverable && latestDeliverableRef.current) {
      latestDeliverableRef.current.scrollIntoView?.({
        behavior,
        block: "start",
      });
      updateScrollState();
      return;
    }

    endRef.current?.scrollIntoView?.({ behavior, block: "end" });
    updateScrollState();
  }, [
    lastMessageId,
    messages.length,
    isGenerating,
    isLatestDeliverable,
    step,
    updateScrollState,
  ]);

  const handleScrollToLatest = () => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    endRef.current?.scrollIntoView?.({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "end",
    });
    scrollContainerRef.current?.focus({ preventScroll: true });
    setIsScrolledUp(false);
  };

  return (
    <div className="relative min-h-0 flex-1">
      {/* relative traps position: absolute descendants (e.g. sr-only legends) inside the scroll container */}
      <div
        ref={scrollContainerRef}
        tabIndex={-1}
        onScroll={updateScrollState}
        role="log"
        aria-live="polite"
        aria-busy={isGenerating}
        aria-label="たっちゃんとのチャット履歴"
        className="chat-scroll chat-scroll-mask relative h-full overflow-y-auto py-4 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] outline-none sm:py-6 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]"
      >
        <div
          ref={contentWrapperRef}
          className="mx-auto flex w-full max-w-4xl flex-col gap-3.5 sm:gap-4"
        >
          {messages.map((message) => {
            if (message.sender === "user") {
              return (
                <div
                  key={message.id}
                  data-print-item="true"
                  className="message-enter flex justify-end print:hidden"
                >
                  <p
                    className={`max-w-[88%] break-words rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-sm leading-relaxed text-white shadow-xs sm:max-w-[70%] sm:px-4 ${theme.primaryBg}`}
                  >
                    {message.text}
                  </p>
                </div>
              );
            }

            if (message.kind === "text") {
              return (
                <div
                  key={message.id}
                  data-print-item="true"
                  className="message-enter flex items-start gap-2 sm:gap-2.5 print:hidden"
                >
                  <CoachAvatar roleId={selectedRoleId} />
                  <div className="surface-card min-w-0 max-w-[86%] break-words rounded-2xl rounded-tl-sm border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 sm:max-w-2xl sm:px-4 sm:py-3">
                    <p>{message.text}</p>
                  </div>
                </div>
              );
            }

            if (message.kind === "coming_soon") {
              return (
                <div
                  key={message.id}
                  data-print-item="true"
                  className="message-enter flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-2.5 print:hidden"
                >
                  <div className="flex items-center gap-2 sm:block">
                    <CoachAvatar roleId={selectedRoleId} />
                    <span className="text-xs font-semibold text-slate-600 sm:hidden">
                      たっちゃん
                    </span>
                  </div>
                  <article className="surface-card min-w-0 w-full rounded-2xl border border-amber-200 border-t-2 border-t-amber-500 bg-amber-50/70 p-4 sm:max-w-xl sm:rounded-tl-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                        準備中
                      </span>
                      <span className="min-w-0 break-words text-xs font-medium text-slate-600">
                        {message.role.department}
                      </span>
                    </div>
                    <h2 className="mt-2 break-words text-base font-bold text-slate-900">
                      {message.role.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                      現在準備中です。オープンしたら、こんな相談ができる予定です。
                    </p>
                    <ul className="mt-3 space-y-1.5 text-sm text-slate-800">
                      {message.role.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600"
                          />
                          <span className="min-w-0 break-words">{item}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 break-words text-xs font-medium text-slate-600">
                      想定プラン: {message.role.pricingHint}
                    </p>
                  </article>
                </div>
              );
            }

            if (message.kind === "error") {
              return (
                <div
                  key={message.id}
                  data-print-item="true"
                  className="message-enter flex items-start gap-2 sm:gap-2.5 print:hidden"
                >
                  <CoachAvatar roleId={selectedRoleId} />
                  <div className="min-w-0 max-w-[86%] break-words rounded-2xl rounded-tl-sm border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900 shadow-xs sm:max-w-2xl sm:px-4 sm:py-3">
                    <p className="font-bold">
                      すみません、うまく作成できませんでした。
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-rose-800">
                      {message.messages.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            }

            const isLastDeliverable = message.id === lastMessageId;
            return (
              <div
                key={message.id}
                ref={isLastDeliverable ? latestDeliverableRef : undefined}
                data-print-item="true"
                data-print-target={
                  printingMessageId === message.id ? "true" : undefined
                }
                className="message-enter flex scroll-mt-3 flex-col gap-1.5 sm:scroll-mt-4 sm:flex-row sm:items-start sm:gap-2.5"
              >
                <div className="flex items-center gap-2 sm:block print:hidden">
                  <CoachAvatar roleId={message.deliverable.roleId} />
                  <span className="text-xs font-semibold text-slate-600 sm:hidden">
                    たっちゃんからの回答
                  </span>
                </div>
                <div className="min-w-0 w-full sm:flex-1">
                  {renderDeliverable(
                    message.deliverable,
                    copiedMessageId === message.id,
                    copyFailedMessageId === message.id,
                    onCopyDeliverable
                      ? () => onCopyDeliverable(message)
                      : undefined,
                    onPrintDeliverable
                      ? () => onPrintDeliverable(message)
                      : undefined,
                    onExportCalendar &&
                      message.deliverable.roleId === "running-coach"
                      ? () => onExportCalendar(message)
                      : undefined,
                    onRequestDirect &&
                      !(
                        message.deliverable.roleId === "life-counselor" &&
                        isHighDistressContext(message.deliverable.request)
                      )
                      ? () => onRequestDirect(message)
                      : undefined,
                    onTrackShare
                      ? (channel) =>
                          onTrackShare(message.deliverable.roleId, channel)
                      : undefined,
                    onOpenPricing,
                  )}
                  {message.deliverable.isSample !== true &&
                    onRateHelpful &&
                    onOpenFeedbackReasons &&
                    onCancelFeedbackReasons &&
                    onSubmitFeedbackReason && (
                      <FeedbackBar
                        roleId={message.deliverable.roleId}
                        status={
                          feedbackByMessageId?.[message.id] ?? IDLE_FEEDBACK
                        }
                        onRateHelpful={() => onRateHelpful(message)}
                        onOpenReasons={() => onOpenFeedbackReasons(message.id)}
                        onCancelReasons={() =>
                          onCancelFeedbackReasons(message.id)
                        }
                        onSubmitReason={(reason) =>
                          onSubmitFeedbackReason(message, reason)
                        }
                        onRegenerateWithReason={
                          onRegenerateWithReason &&
                          !isGenerating &&
                          !(
                            (message.deliverable.roleId === "running-coach" ||
                              message.deliverable.roleId ===
                                "automation-engineer") &&
                            message.deliverable.restoredFromHistory
                          )
                            ? (reason) =>
                                onRegenerateWithReason(message, reason)
                            : undefined
                        }
                        onOpenTip={
                          onOpenTip &&
                          !(
                            message.deliverable.roleId === "life-counselor" &&
                            isHighDistressContext(message.deliverable.request)
                          )
                            ? () => onOpenTip(message.deliverable.roleId)
                            : undefined
                        }
                      />
                    )}
                  {isLastDeliverable &&
                    !isGenerating &&
                    onSelectRole &&
                    !(
                      message.deliverable.roleId === "life-counselor" &&
                      isHighDistressContext(message.deliverable.request)
                    ) && (
                      <CrossShiftSuggestion
                        currentRoleId={message.deliverable.roleId}
                        roles={roles}
                        onSelectRole={onSelectRole}
                      />
                    )}
                </div>
              </div>
            );
          })}

          {showWelcomeGrid && (
            <div
              ref={welcomeGridRef}
              data-print-item="true"
              className="scroll-mt-3 sm:scroll-mt-4 print:hidden"
            >
              <WelcomeShiftGrid
                roles={roles}
                onSelectRole={onSelectRole}
                onPreviewSample={onPreviewSample}
                onOpenGuide={onOpenGuide}
                onOpenDirectChat={
                  onNavigate ? () => onNavigate("/direct") : undefined
                }
              />
              {onNavigate && (
                <AppFooter currentRoute="/" onNavigate={onNavigate} />
              )}
            </div>
          )}

          {isGenerating && (
            <div
              data-print-item="true"
              className="message-enter flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-2.5 print:hidden"
            >
              <div className="flex items-center gap-2 sm:block">
                <CoachAvatar roleId={selectedRoleId} />
                <span className="text-xs font-semibold text-slate-600 sm:hidden">
                  たっちゃんが作成中
                </span>
              </div>
              <div className="min-w-0 w-full sm:flex-1">
                <GeneratingSkeletonCard
                  key={selectedRoleId ?? "default"}
                  roleId={selectedRoleId}
                />
              </div>
            </div>
          )}

          <div ref={endRef} aria-hidden="true" />
        </div>
      </div>

      {isScrolledUp && !showWelcomeGrid && (
        <button
          type="button"
          onClick={handleScrollToLatest}
          className={`surface-card absolute bottom-3 right-[max(0.75rem,env(safe-area-inset-right))] z-10 inline-flex min-h-10 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none print:hidden ${theme.focusOutline}`}
        >
          <ArrowDownIcon className="h-3.5 w-3.5" />
          <span>最新へ</span>
        </button>
      )}
    </div>
  );
}
