import { type FormEvent, useEffect, useRef } from "react";
import type {
  ChatStep,
  CopyStatus,
  CustomInputConfig,
  IntakeProgress,
  QuickReplyOption,
} from "../../shared/shift-chat.ts";

interface QuickReplyDockProps {
  readonly step: ChatStep;
  readonly options: readonly QuickReplyOption[];
  readonly intakeProgress: IntakeProgress | null;
  readonly canGoBack: boolean;
  readonly customInputConfig: CustomInputConfig | null;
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
    case "set_distance":
    case "set_level":
    case "set_sessions":
    case "set_fatigue":
    case "set_note":
    case "set_tutor_grade":
    case "set_tutor_subject":
    case "set_tutor_topic":
    case "set_tutor_stuck":
    case "set_tutor_style":
    case "set_tutor_note":
    case "set_auto_domain":
    case "set_auto_scale":
    case "set_auto_tool":
    case "set_auto_pain":
    case "set_auto_comfort":
    case "set_auto_budget":
    case "set_auto_note":
    case "set_life_topic":
    case "set_life_load":
    case "set_life_worry":
    case "set_life_goal":
    case "set_life_tone":
    case "set_life_note":
      return `${option.kind}-${String(option.value) || "none"}`;
    case "open_custom_input":
    case "retry":
    case "copy_deliverable":
    case "adjust_deliverable":
    case "restart_role":
    case "back_to_roles":
      return option.kind;
    default: {
      const exhaustiveCheck: never = option;
      return exhaustiveCheck;
    }
  }
}

const GRID_LAYOUT_STEPS: ReadonlySet<ChatStep> = new Set([
  "select_role",
  "ask_level",
  "ask_note",
  "ask_tutor_topic",
  "ask_tutor_stuck",
  "ask_tutor_style",
  "ask_tutor_note",
  "ask_auto_domain",
  "ask_auto_scale",
  "ask_auto_tool",
  "ask_auto_pain",
  "ask_auto_comfort",
  "ask_auto_budget",
  "ask_auto_note",
  "ask_life_topic",
  "ask_life_load",
  "ask_life_worry",
  "ask_life_goal",
  "ask_life_tone",
  "ask_life_note",
]);

function shouldUseGridLayout(
  step: ChatStep,
  options: readonly QuickReplyOption[],
): boolean {
  return options.length > 0 && GRID_LAYOUT_STEPS.has(step);
}

function getOptionButtonClass(
  option: QuickReplyOption,
  isGridItem: boolean,
): string {
  const shape = isGridItem
    ? "w-full justify-between rounded-2xl px-3.5 py-2.5 leading-snug last:odd:sm:col-span-2"
    : "rounded-full px-3.5 py-2 sm:px-4";
  const base = `inline-flex min-h-11 items-center gap-2 border text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${shape}`;

  if (option.kind === "copy_deliverable" || option.kind === "retry") {
    return `${base} border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800`;
  }

  if (option.kind === "select_role") {
    return option.tone === "primary"
      ? `${base} border-emerald-400 bg-white text-stone-900 shadow-xs hover:border-emerald-600 hover:bg-emerald-50/70`
      : `${base} border-stone-300 bg-stone-50 text-stone-700 hover:border-stone-400 hover:bg-stone-100`;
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
  customInputConfig,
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

  const hasCustomConfig = customInputConfig !== null;
  const isMultiline = customInputConfig?.multiline ?? false;

  useEffect(() => {
    const wasOpen = prevCustomOpenRef.current;
    const sameStep = prevStepRef.current === step;
    prevCustomOpenRef.current = isCustomInputOpen;
    prevStepRef.current = step;

    if (isCustomInputOpen && hasCustomConfig) {
      if (isMultiline) {
        textareaRef.current?.focus();
      } else {
        inputRef.current?.focus();
      }
      return;
    }

    if (wasOpen && sameStep) {
      customTriggerRef.current?.focus();
    }
  }, [isCustomInputOpen, step, hasCustomConfig, isMultiline]);

  const customInputOption = options.find(
    (option) => option.kind === "open_custom_input",
  );
  const mainOptions = customInputOption
    ? options.filter((option) => option.kind !== "open_custom_input")
    : options;
  const useGrid = shouldUseGridLayout(step, mainOptions);

  return (
    <section
      aria-label="回答の選択肢"
      className="shrink-0 border-t border-stone-200 bg-white/95 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] shadow-[0_-4px_16px_-10px_rgba(0,0,0,0.12)] backdrop-blur sm:pt-3 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]"
    >
      <div className="mx-auto w-full max-w-4xl">
        {step === "generating" ? (
          <div className="flex items-center justify-center py-2.5 text-sm font-medium text-stone-600">
            作成中です。そのまま少しだけお待ちください...
          </div>
        ) : isCustomInputOpen && customInputConfig ? (
          <form
            onSubmit={onCustomInputSubmit}
            className="space-y-2.5"
            noValidate
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="chat-custom-input"
                className="min-w-0 break-words text-sm font-bold text-stone-900"
              >
                {customInputConfig.label}
              </label>
              <span className="shrink-0 text-xs font-medium text-stone-600">
                {customInputValue.length}/{customInputConfig.maxLength}
              </span>
            </div>

            {customInputConfig.multiline ? (
              <textarea
                ref={textareaRef}
                id="chat-custom-input"
                rows={2}
                value={customInputValue}
                maxLength={customInputConfig.maxLength}
                aria-invalid={customInputError !== null}
                aria-describedby={
                  customInputError !== null ? "chat-custom-error" : undefined
                }
                onChange={(event) => onCustomInputChange(event.target.value)}
                placeholder={customInputConfig.placeholder}
                className="block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-500 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 [@media(pointer:fine)]:text-sm"
              />
            ) : (
              <input
                ref={inputRef}
                id="chat-custom-input"
                type="text"
                value={customInputValue}
                maxLength={customInputConfig.maxLength}
                aria-invalid={customInputError !== null}
                aria-describedby={
                  customInputError !== null ? "chat-custom-error" : undefined
                }
                onChange={(event) => onCustomInputChange(event.target.value)}
                placeholder={customInputConfig.placeholder}
                className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-500 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 [@media(pointer:fine)]:text-sm"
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

            <p className="text-xs text-stone-600">
              ※ 氏名や連絡先などの個人情報は入力しないでください。
            </p>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onCloseCustomInput}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:flex-none"
              >
                選択肢に戻る
              </button>
              <button
                type="submit"
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:flex-none"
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
          <div className="space-y-2">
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
                      className="h-full rounded-full bg-emerald-700 transition-all"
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
                    className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    ← 1つ戻る
                  </button>
                )}
              </div>
            )}

            <div
              className={`-mx-1 max-h-[min(40dvh,15rem)] overflow-y-auto p-1 ${
                useGrid
                  ? "grid grid-cols-1 gap-2 sm:grid-cols-2"
                  : "flex flex-wrap gap-2"
              }`}
            >
              {mainOptions.map((option) => (
                <button
                  key={getOptionKey(option)}
                  type="button"
                  onClick={() => onSelectOption(option)}
                  className={getOptionButtonClass(option, useGrid)}
                >
                  <span className="min-w-0 break-words">{option.label}</span>
                  {option.kind === "select_role" && option.badge && (
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${
                        option.tone === "primary"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {option.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {customInputOption && (
              <div className="pt-0.5">
                <button
                  ref={customTriggerRef}
                  type="button"
                  onClick={() => onSelectOption(customInputOption)}
                  className="inline-flex min-h-11 w-full items-center justify-center break-words rounded-full border border-dashed border-stone-400 bg-stone-50 px-4 py-2 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:w-auto"
                >
                  {customInputOption.label}
                </button>
              </div>
            )}

            {copyStatus === "copied" && step === "delivered" && (
              <p aria-live="polite" className="sr-only">
                クリップボードにコピーしました。
              </p>
            )}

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
