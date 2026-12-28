import { useEffect, useRef } from "react";
import {
  FEEDBACK_REASON_CHOICES,
  type FeedbackRating,
  type FeedbackReason,
} from "../../shared/telemetry.ts";

export type FeedbackUiState =
  | { readonly kind: "idle" }
  | { readonly kind: "picking_reason" }
  | { readonly kind: "submitted"; readonly rating: FeedbackRating };

interface FeedbackBarProps {
  readonly status: FeedbackUiState;
  readonly onRateHelpful: () => void;
  readonly onOpenReasons: () => void;
  readonly onCancelReasons: () => void;
  readonly onSubmitReason: (reason?: FeedbackReason) => void;
}

const FOCUS_RING_CLASS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

export function FeedbackBar({
  status,
  onRateHelpful,
  onOpenReasons,
  onCancelReasons,
  onSubmitReason,
}: FeedbackBarProps) {
  const firstReasonRef = useRef<HTMLButtonElement | null>(null);
  const submittedTextRef = useRef<HTMLParagraphElement | null>(null);
  const needsWorkButtonRef = useRef<HTMLButtonElement | null>(null);
  const prevKindRef = useRef<FeedbackUiState["kind"]>(status.kind);

  useEffect(() => {
    const prevKind = prevKindRef.current;
    prevKindRef.current = status.kind;
    if (prevKind === status.kind) {
      return;
    }

    if (status.kind === "picking_reason") {
      firstReasonRef.current?.focus();
    } else if (status.kind === "submitted") {
      submittedTextRef.current?.focus();
    } else if (status.kind === "idle" && prevKind === "picking_reason") {
      needsWorkButtonRef.current?.focus();
    }
  }, [status.kind]);

  if (status.kind === "submitted") {
    return (
      <div className="mt-2.5 rounded-xl border border-stone-200 bg-stone-100/80 px-3.5 py-2.5 text-xs font-medium text-stone-700 sm:px-4">
        <p ref={submittedTextRef} tabIndex={-1} className="outline-none">
          ありがとうございます。いただいた声を改善に活かします。
        </p>
      </div>
    );
  }

  return (
    <fieldset className="mt-2.5 min-w-0 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 shadow-xs sm:px-4">
      <legend className="sr-only">回答のフィードバック</legend>
      {status.kind === "idle" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-stone-600">
            この回答は役立ちましたか？
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRateHelpful}
              className={`inline-flex min-h-11 items-center rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 ${FOCUS_RING_CLASS}`}
            >
              役に立った
            </button>
            <button
              ref={needsWorkButtonRef}
              type="button"
              onClick={onOpenReasons}
              className={`inline-flex min-h-11 items-center rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 ${FOCUS_RING_CLASS}`}
            >
              もう少し
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-stone-700">
            どのあたりが気になりましたか？（任意）
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {FEEDBACK_REASON_CHOICES.map((choice, index) => (
              <button
                key={choice.value}
                ref={index === 0 ? firstReasonRef : undefined}
                type="button"
                onClick={() => onSubmitReason(choice.value)}
                className={`inline-flex min-h-11 items-center rounded-full border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100 ${FOCUS_RING_CLASS}`}
              >
                {choice.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSubmitReason(undefined)}
              className={`inline-flex min-h-11 items-center rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 ${FOCUS_RING_CLASS}`}
            >
              理由なしで送る
            </button>
            <button
              type="button"
              onClick={onCancelReasons}
              className={`inline-flex min-h-11 items-center rounded-full border border-transparent px-3 py-1.5 text-xs font-medium text-stone-600 underline underline-offset-2 hover:text-stone-900 ${FOCUS_RING_CLASS}`}
            >
              戻る
            </button>
          </div>
        </div>
      )}
    </fieldset>
  );
}
