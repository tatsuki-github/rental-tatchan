import { useEffect, useRef } from "react";
import type { ShiftRoleId } from "../../shared/shifts.ts";
import {
  FEEDBACK_REASON_CHOICES,
  type FeedbackRating,
  type FeedbackReason,
} from "../../shared/telemetry.ts";
import { getShiftTheme } from "../shift-theme.ts";
import {
  CheckIcon,
  EditNoteIcon,
  RotateCcwIcon,
  ThumbsUpIcon,
} from "./Icons.tsx";

export type FeedbackUiState =
  | { readonly kind: "idle" }
  | { readonly kind: "picking_reason" }
  | {
      readonly kind: "submitted";
      readonly rating: FeedbackRating;
      readonly reason?: FeedbackReason;
    };

interface FeedbackBarProps {
  readonly roleId: ShiftRoleId;
  readonly status: FeedbackUiState;
  readonly onRateHelpful: () => void;
  readonly onOpenReasons: () => void;
  readonly onCancelReasons: () => void;
  readonly onSubmitReason: (reason?: FeedbackReason) => void;
  readonly onRegenerateWithReason?: (reason: FeedbackReason) => void;
  readonly onOpenTip?: () => void;
}

export function FeedbackBar({
  roleId,
  status,
  onRateHelpful,
  onOpenReasons,
  onCancelReasons,
  onSubmitReason,
  onRegenerateWithReason,
  onOpenTip,
}: FeedbackBarProps) {
  const firstReasonRef = useRef<HTMLButtonElement | null>(null);
  const submittedTextRef = useRef<HTMLParagraphElement | null>(null);
  const needsWorkButtonRef = useRef<HTMLButtonElement | null>(null);
  const prevKindRef = useRef<FeedbackUiState["kind"]>(status.kind);
  const theme = getShiftTheme(roleId);
  const focusRingClass = `focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.focusOutline}`;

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
    const canRedo =
      status.rating === "needs_work" &&
      status.reason !== undefined &&
      onRegenerateWithReason !== undefined;
    const redoReason = status.reason;
    const canTip = status.rating === "helpful" && onOpenTip !== undefined;
    return (
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100/90 px-3.5 py-2.5 text-xs font-medium text-slate-700 sm:px-4 print:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <CheckIcon className={`h-4 w-4 shrink-0 ${theme.iconText}`} />
          <p ref={submittedTextRef} tabIndex={-1} className="outline-none">
            ありがとうございます。いただいた声を改善に活かします。
          </p>
        </div>
        {canTip && (
          <button
            type="button"
            onClick={onOpenTip}
            className={`inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-50 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${focusRingClass}`}
          >
            よければ1杯分で応援する
          </button>
        )}
        {canRedo && redoReason !== undefined && (
          <button
            type="button"
            onClick={() => onRegenerateWithReason(redoReason)}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${focusRingClass}`}
          >
            <RotateCcwIcon className="h-3.5 w-3.5 shrink-0" />
            <span>この理由を反映して作り直す</span>
          </button>
        )}
      </div>
    );
  }

  return (
    // Keep position: relative so the sr-only <legend> cannot escape [role="log"]
    // and inflate the outer document height.
    <fieldset className="relative mt-2.5 min-w-0 rounded-xl border border-slate-200/80 bg-white/90 px-3.5 py-2.5 sm:px-4 print:hidden">
      <legend className="sr-only">回答のフィードバック</legend>
      {status.kind === "idle" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">
            この回答は役立ちましたか？
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRateHelpful}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${focusRingClass}`}
            >
              <ThumbsUpIcon className="h-3.5 w-3.5 shrink-0" />
              <span>役に立った</span>
            </button>
            <button
              ref={needsWorkButtonRef}
              type="button"
              onClick={onOpenReasons}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${focusRingClass}`}
            >
              <EditNoteIcon className="h-3.5 w-3.5 shrink-0" />
              <span>もう少し</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-slate-700">
            どのあたりが気になりましたか？（任意）
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {FEEDBACK_REASON_CHOICES.map((choice, index) => (
              <button
                key={choice.value}
                ref={index === 0 ? firstReasonRef : undefined}
                type="button"
                onClick={() => onSubmitReason(choice.value)}
                className={`inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${focusRingClass}`}
              >
                {choice.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSubmitReason(undefined)}
              className={`inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${focusRingClass}`}
            >
              理由なしで送る
            </button>
            <button
              type="button"
              onClick={onCancelReasons}
              className={`inline-flex min-h-11 items-center rounded-full border border-transparent px-3 py-1.5 text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900 ${focusRingClass}`}
            >
              戻る
            </button>
          </div>
        </div>
      )}
    </fieldset>
  );
}
