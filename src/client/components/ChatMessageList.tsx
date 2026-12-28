import { useEffect, useRef } from "react";
import type {
  ChatDeliverable,
  ChatMessage,
  DeliverableChatMessage,
} from "../../shared/shift-chat.ts";
import type { FeedbackReason } from "../../shared/telemetry.ts";
import { AutomationDeliverableCard } from "./AutomationDeliverableCard.tsx";
import { FeedbackBar, type FeedbackUiState } from "./FeedbackBar.tsx";
import { LifeCounselorDeliverableCard } from "./LifeCounselorDeliverableCard.tsx";
import { PlanDeliverableCard } from "./PlanDeliverableCard.tsx";
import { TutorDeliverableCard } from "./TutorDeliverableCard.tsx";

const IDLE_FEEDBACK: FeedbackUiState = { kind: "idle" };

interface ChatMessageListProps {
  readonly messages: readonly ChatMessage[];
  readonly isGenerating: boolean;
  readonly generatingText: string;
  readonly feedbackByMessageId?: Readonly<Record<string, FeedbackUiState>>;
  readonly onRateHelpful?: (message: DeliverableChatMessage) => void;
  readonly onOpenFeedbackReasons?: (messageId: string) => void;
  readonly onCancelFeedbackReasons?: (messageId: string) => void;
  readonly onSubmitFeedbackReason?: (
    message: DeliverableChatMessage,
    reason?: FeedbackReason,
  ) => void;
}

function CoachAvatar() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white shadow-xs"
    >
      た
    </span>
  );
}

function renderDeliverable(deliverable: ChatDeliverable) {
  switch (deliverable.roleId) {
    case "running-coach":
      return <PlanDeliverableCard response={deliverable.response} />;
    case "whyly-tutor":
      return <TutorDeliverableCard response={deliverable.response} />;
    case "automation-engineer":
      return <AutomationDeliverableCard response={deliverable.response} />;
    case "life-counselor":
      return (
        <LifeCounselorDeliverableCard
          request={deliverable.request}
          response={deliverable.response}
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
  isGenerating,
  generatingText,
  feedbackByMessageId,
  onRateHelpful,
  onOpenFeedbackReasons,
  onCancelFeedbackReasons,
  onSubmitFeedbackReason,
}: ChatMessageListProps) {
  const endRef = useRef<HTMLDivElement | null>(null);
  const latestDeliverableRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);
  const lastMessage = messages.at(-1);
  const lastMessageId = lastMessage?.id;
  const isLatestDeliverable =
    lastMessage?.kind === "deliverable" && !isGenerating;

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    if (lastMessageId === undefined && !isGenerating) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    const behavior = prefersReducedMotion ? "auto" : "smooth";

    if (isLatestDeliverable && latestDeliverableRef.current) {
      latestDeliverableRef.current.scrollIntoView?.({
        behavior,
        block: "start",
      });
      return;
    }

    endRef.current?.scrollIntoView?.({ behavior, block: "end" });
  }, [lastMessageId, isGenerating, isLatestDeliverable]);

  return (
    <div
      role="log"
      aria-live="polite"
      aria-busy={isGenerating}
      aria-label="たっちゃんとのチャット履歴"
      className="min-h-0 flex-1 overflow-y-auto py-4 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:py-6 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-3.5 sm:gap-4">
        {messages.map((message) => {
          if (message.sender === "user") {
            return (
              <div key={message.id} className="flex justify-end">
                <p className="max-w-[88%] break-words rounded-2xl rounded-tr-sm bg-emerald-700 px-3.5 py-2.5 text-sm leading-relaxed text-white shadow-xs sm:max-w-[70%] sm:px-4">
                  {message.text}
                </p>
              </div>
            );
          }

          if (message.kind === "text") {
            return (
              <div
                key={message.id}
                className="flex items-start gap-2 sm:gap-2.5"
              >
                <CoachAvatar />
                <div className="min-w-0 max-w-[86%] break-words rounded-2xl rounded-tl-sm border border-stone-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-stone-800 shadow-xs sm:max-w-2xl sm:px-4 sm:py-3">
                  <p>{message.text}</p>
                </div>
              </div>
            );
          }

          if (message.kind === "coming_soon") {
            return (
              <div
                key={message.id}
                className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-2.5"
              >
                <div className="flex items-center gap-2 sm:block">
                  <CoachAvatar />
                  <span className="text-xs font-semibold text-stone-600 sm:hidden">
                    たっちゃん
                  </span>
                </div>
                <article className="min-w-0 w-full rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 shadow-xs sm:max-w-xl sm:rounded-tl-sm sm:p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                      準備中
                    </span>
                    <span className="min-w-0 break-words text-xs font-medium text-stone-600">
                      {message.role.department}
                    </span>
                  </div>
                  <h2 className="mt-2 break-words text-base font-bold text-stone-900">
                    {message.role.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-700">
                    現在準備中です。オープンしたら、こんな相談ができる予定です。
                  </p>
                  <ul className="mt-3 space-y-1.5 text-sm text-stone-800">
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
                  <p className="mt-3 break-words text-xs font-medium text-stone-600">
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
                className="flex items-start gap-2 sm:gap-2.5"
              >
                <CoachAvatar />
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
              className="flex scroll-mt-3 flex-col gap-1.5 sm:scroll-mt-4 sm:flex-row sm:items-start sm:gap-2.5"
            >
              <div className="flex items-center gap-2 sm:block">
                <CoachAvatar />
                <span className="text-xs font-semibold text-stone-600 sm:hidden">
                  たっちゃんからの回答
                </span>
              </div>
              <div className="min-w-0 w-full sm:flex-1">
                {renderDeliverable(message.deliverable)}
                {onRateHelpful &&
                  onOpenFeedbackReasons &&
                  onCancelFeedbackReasons &&
                  onSubmitFeedbackReason && (
                    <FeedbackBar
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
                    />
                  )}
              </div>
            </div>
          );
        })}

        {isGenerating && (
          <div className="flex items-start gap-2 sm:gap-2.5">
            <CoachAvatar />
            <div className="flex min-w-0 max-w-[86%] items-center gap-2.5 rounded-2xl rounded-tl-sm border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-700 shadow-xs sm:gap-3 sm:px-4 sm:py-3">
              <span
                className="inline-flex shrink-0 items-center gap-1"
                aria-hidden="true"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-600 motion-safe:animate-bounce" />
                <span className="h-2 w-2 rounded-full bg-emerald-600 motion-safe:animate-bounce [animation-delay:120ms]" />
                <span className="h-2 w-2 rounded-full bg-emerald-600 motion-safe:animate-bounce [animation-delay:240ms]" />
              </span>
              <span className="min-w-0 break-words">{generatingText}</span>
            </div>
          </div>
        )}

        <div ref={endRef} aria-hidden="true" />
      </div>
    </div>
  );
}
