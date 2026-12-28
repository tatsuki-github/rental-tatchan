import { type FormEvent, useEffect, useRef } from "react";
import type {
  ChatStep,
  CopyStatus,
  IntakeProgress,
  QuickReplyOption,
} from "../../shared/running-coach-chat.ts";
import {
  MAX_CURRENT_LEVEL_LENGTH,
  MAX_NOTE_LENGTH,
} from "../../shared/running-coach.ts";

interface QuickReplyDockProps {
  readonly step: ChatStep;
  readonly options: readonly QuickReplyOption[];
  readonly intakeProgress: IntakeProgress | null;
  readonly canGoBack: boolean;
  readonly isCustomInputOpen: boolean;
  readonly customInputValue: string;
  readonly customInputError: string | null;
  readonly copyStatus: CopyStatus;
  readonly onSelectOption: (option: QuickReplyOption) => void;
  readonly onGoBack: () => void;
  readonly onCustomInputChange: (value: string) => void;
  readonly onCustomInputSubmit: (event: FormEvent<HTMLFormElement>) => void;
  readonly onCloseCustomInput: () => void;
}

function getOptionKey(option: QuickReplyOption): string {
  switch (option.kind) {
    case "select_role":
      return `select_role-${option.roleId}`;
    case "set_category":
      return `set_category-${option.value}`;
    case "set_distance":
      return `set_distance-${option.value}`;
    case "set_level":
      return `set_level-${option.value}`;
    case "set_sessions":
      return `set_sessions-${option.value}`;
    case "set_fatigue":
      return `set_fatigue-${option.value}`;
    case "set_note":
      return `set_note-${option.value || "none"}`;
    case "open_custom_input":
    case "retry":
    case "copy_plan":
    case "make_lighter":
    case "restart_coach":
    case "back_to_roles":
      return option.kind;
    default: {
      const exhaustiveCheck: never = option;
      return exhaustiveCheck;
    }
  }
}

function getOptionButtonClass(option: QuickReplyOption): string {
  const base =
    "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

  if (option.kind === "copy_plan" || option.kind === "retry") {
    return `${base} border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800`;
  }

  if (option.kind === "select_role" && option.tone === "primary") {
    return `${base} border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800`;
  }

  if (option.kind === "open_custom_input") {
    return `${base} border-dashed border-stone-400 bg-stone-50 text-stone-700 hover:bg-stone-100`;
  }

  return `${base} border-stone-300 bg-white text-stone-800 hover:border-emerald-400 hover:bg-emerald-50`;
}

export function QuickReplyDock({
  step,
  options,
  intakeProgress,
  canGoBack,
  isCustomInputOpen,
  customInputValue,
  customInputError,
  copyStatus,
  onSelectOption,
  onGoBack,
  onCustomInputChange,
  onCustomInputSubmit,
  onCloseCustomInput,
}: QuickReplyDockProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const customTriggerRef = useRef<HTMLButtonElement | null>(null);
  const prevCustomOpenRef = useRef(false);
  const prevStepRef = useRef<ChatStep>(step);

  useEffect(() => {
    const wasOpen = prevCustomOpenRef.current;
    const sameStep = prevStepRef.current === step;
    prevCustomOpenRef.current = isCustomInputOpen;
    prevStepRef.current = step;

    if (isCustomInputOpen) {
      if (step === "ask_level") {
        inputRef.current?.focus();
      } else if (step === "ask_note") {
        textareaRef.current?.focus();
      }
      return;
    }

    if (wasOpen && sameStep) {
      customTriggerRef.current?.focus();
    }
  }, [isCustomInputOpen, step]);

  const isLevelInput = step === "ask_level";
  const maxLength = isLevelInput ? MAX_CURRENT_LEVEL_LENGTH : MAX_NOTE_LENGTH;
  const inputLabel = isLevelInput
    ? "現在の走力（タイムや普段のペース）"
    : "ひとこと相談の内容";
  const placeholder = isLevelInput
    ? "例: 3000m 10分30秒 / 普段ジョグはキロ5分30秒"
    : "例: 2週間後に記録会がある / 最近ふくらはぎが少し張り気味";

  return (
    <section
      aria-label="回答の選択肢"
      className="shrink-0 border-t border-stone-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-6"
    >
      <div className="mx-auto w-full max-w-3xl">
        {step === "generating" ? (
          <div className="flex items-center justify-center py-2.5 text-sm font-medium text-stone-600">
            メニューを作成中です。そのまま少しだけお待ちください...
          </div>
        ) : isCustomInputOpen ? (
          <form onSubmit={onCustomInputSubmit} className="space-y-3" noValidate>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="chat-custom-input"
                className="text-sm font-bold text-stone-900"
              >
                {inputLabel}
              </label>
              <span className="shrink-0 text-xs font-medium text-stone-500">
                {customInputValue.length}/{maxLength}
              </span>
            </div>

            {isLevelInput ? (
              <input
                ref={inputRef}
                id="chat-custom-input"
                type="text"
                value={customInputValue}
                maxLength={maxLength}
                aria-invalid={customInputError !== null}
                aria-describedby={
                  customInputError !== null ? "chat-custom-error" : undefined
                }
                onChange={(event) => onCustomInputChange(event.target.value)}
                placeholder={placeholder}
                className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:text-sm"
              />
            ) : (
              <textarea
                ref={textareaRef}
                id="chat-custom-input"
                rows={2}
                value={customInputValue}
                maxLength={maxLength}
                aria-invalid={customInputError !== null}
                aria-describedby={
                  customInputError !== null ? "chat-custom-error" : undefined
                }
                onChange={(event) => onCustomInputChange(event.target.value)}
                placeholder={placeholder}
                className="block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:text-sm"
              />
            )}

            {customInputError !== null && (
              <p
                id="chat-custom-error"
                role="alert"
                className="text-xs font-medium text-rose-700"
              >
                {customInputError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onCloseCustomInput}
                className="inline-flex min-h-11 items-center rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                選択肢に戻る
              </button>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                送信する
              </button>
            </div>
          </form>
        ) : options.length === 0 ? (
          <p className="py-2 text-center text-sm text-stone-600">
            現在選べるシフトがありません。
          </p>
        ) : (
          <div className="space-y-2.5">
            {intakeProgress !== null && (
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-stone-600">
                    質問 {intakeProgress.current} / {intakeProgress.total}
                  </span>
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-stone-200"
                  >
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{
                        width: `${Math.round((intakeProgress.current / intakeProgress.total) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {canGoBack && (
                  <button
                    type="button"
                    onClick={onGoBack}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2.5 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    ← 1つ戻る
                  </button>
                )}
              </div>
            )}

            <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto py-0.5">
              {options.map((option) => (
                <button
                  key={getOptionKey(option)}
                  ref={
                    option.kind === "open_custom_input"
                      ? customTriggerRef
                      : undefined
                  }
                  type="button"
                  onClick={() => onSelectOption(option)}
                  className={getOptionButtonClass(option)}
                >
                  <span>{option.label}</span>
                  {option.kind === "select_role" && option.badge && (
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
                        option.tone === "primary"
                          ? "bg-emerald-800 text-emerald-50"
                          : "border border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {option.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {copyStatus === "failed" && step === "delivered" && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                クリップボードへのコピーに失敗しました。
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
