import { type FormEvent, type KeyboardEvent, useEffect, useRef } from "react";
import type {
  ChatStep,
  CopyStatus,
  CustomInputConfig,
  IntakeDepth,
  IntakeProgress,
  IntakeQuestionCounts,
  IntakeSummaryChip,
  QuickReplyOption,
} from "../../shared/shift-chat.ts";
import type { ShiftRoleId } from "../../shared/shifts.ts";
import { getShiftTheme } from "../shift-theme.ts";
import { ArrowLeftIcon, CheckIcon, CopyIcon, RotateCcwIcon } from "./Icons.tsx";

interface QuickReplyDockProps {
  readonly step: ChatStep;
  readonly selectedRoleId: ShiftRoleId | null;
  readonly options: readonly QuickReplyOption[];
  readonly intakeProgress: IntakeProgress | null;
  readonly intakeDepth?: IntakeDepth;
  readonly intakeQuestionCounts?: IntakeQuestionCounts | null;
  readonly summaryChips?: readonly IntakeSummaryChip[];
  readonly hasWelcomeGrid?: boolean;
  readonly canGoBack: boolean;
  readonly customInputConfig: CustomInputConfig | null;
  readonly isCustomInputOpen: boolean;
  readonly customInputValue: string;
  readonly customInputError: string | null;
  readonly copyStatus: CopyStatus;
  readonly onSelectOption: (option: QuickReplyOption) => void;
  readonly onGoBack: () => void;
  readonly onChangeIntakeDepth?: (depth: IntakeDepth) => void;
  readonly onJumpToStep?: (step: ChatStep) => void;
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
    case "set_season_best":
    case "set_weekly_mileage":
    case "set_race_timeline":
    case "set_sessions":
    case "set_schedule":
    case "set_quality_sessions":
    case "set_quality_mix":
    case "set_fatigue":
    case "set_discomfort":
    case "set_training_env":
    case "set_focus_challenge":
    case "set_note":
    case "set_tutor_grade":
    case "set_tutor_subject":
    case "set_tutor_topic":
    case "set_tutor_stuck":
    case "set_tutor_style":
    case "set_tutor_urgency":
    case "set_tutor_level":
    case "set_tutor_note":
    case "set_auto_domain":
    case "set_auto_scale":
    case "set_auto_tool":
    case "set_auto_pain":
    case "set_auto_comfort":
    case "set_auto_budget":
    case "set_auto_frequency":
    case "set_auto_risk":
    case "set_auto_note":
    case "set_life_topic":
    case "set_life_load":
    case "set_life_energy":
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
    case "followup_deliverable":
      return `followup_deliverable-${option.followupId}`;
    case "preview_sample":
      return `preview_sample-${option.roleId}`;
    default: {
      const exhaustiveCheck: never = option;
      return exhaustiveCheck;
    }
  }
}

const GRID_LAYOUT_STEPS: ReadonlySet<ChatStep> = new Set([
  "ask_level",
  "ask_season_best",
  "ask_weekly_mileage",
  "ask_race_timeline",
  "ask_schedule",
  "ask_quality_sessions",
  "ask_quality_mix",
  "ask_discomfort",
  "ask_training_env",
  "ask_focus_challenge",
  "ask_note",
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
  isHorizontalStrip: boolean,
  roleId: ShiftRoleId | null,
): string {
  const activeRoleId = option.kind === "select_role" ? option.roleId : roleId;
  const theme = getShiftTheme(activeRoleId);
  const shape = isGridItem
    ? "w-full justify-between rounded-2xl px-3.5 py-2.5 leading-snug last:odd:sm:col-span-2"
    : isHorizontalStrip
      ? "shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 sm:px-4"
      : "rounded-full px-3.5 py-2 sm:px-4";
  const base = `inline-flex min-h-11 items-center gap-2 border text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline} ${shape}`;

  if (option.kind === "copy_deliverable" || option.kind === "retry") {
    return `${base} ${theme.primaryBorder} ${theme.primaryBg} text-white ${theme.primaryHoverBg}`;
  }

  if (option.kind === "select_role") {
    return option.tone === "primary"
      ? `${base} border-slate-200 bg-white text-slate-900 shadow-xs ${theme.accentHoverBorder} ${theme.accentHoverBg}`
      : `${base} border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-400 hover:bg-slate-100`;
  }

  if (option.kind === "open_custom_input") {
    return `${base} border-dashed border-slate-400 bg-slate-50 text-slate-700 hover:bg-slate-100`;
  }

  return `${base} border-slate-200 bg-white text-slate-800 ${theme.accentHoverBorder} ${theme.accentHoverBg}`;
}

export function QuickReplyDock({
  step,
  selectedRoleId,
  options,
  intakeProgress,
  intakeDepth = "detailed",
  intakeQuestionCounts = null,
  summaryChips = [],
  hasWelcomeGrid = false,
  canGoBack,
  customInputConfig,
  isCustomInputOpen,
  customInputValue,
  customInputError,
  copyStatus,
  onSelectOption,
  onGoBack,
  onChangeIntakeDepth,
  onJumpToStep,
  onCustomInputChange,
  onCustomInputSubmit,
  onCloseCustomInput,
}: QuickReplyDockProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const customTriggerRef = useRef<HTMLButtonElement | null>(null);
  const prevCustomOpenRef = useRef(false);
  const prevStepRef = useRef<ChatStep>(step);

  const theme = getShiftTheme(selectedRoleId);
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

  const handleFormKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (
      event.key === "Escape" &&
      !event.nativeEvent.isComposing &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      onCloseCustomInput();
    }
  };

  const customInputOption = options.find(
    (option) => option.kind === "open_custom_input",
  );
  const mainOptions = customInputOption
    ? options.filter((option) => option.kind !== "open_custom_input")
    : options;
  const useGrid = shouldUseGridLayout(step, mainOptions);
  const useDeliveredStrip = step === "delivered" && !useGrid;

  const showRoleSelectionHint =
    step === "select_role" && hasWelcomeGrid && options.length > 0;

  return (
    <section
      aria-label="回答の選択肢"
      className="relative shrink-0 border-t border-slate-200/80 bg-white/95 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] shadow-[0_-6px_20px_-14px_rgba(15,23,42,0.16)] backdrop-blur sm:pt-3 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] print:hidden"
    >
      <div className="mx-auto w-full max-w-4xl">
        {step === "generating" ? (
          <div className="flex items-center justify-center py-2.5 text-sm font-medium text-slate-600">
            作成中です。そのまま少しだけお待ちください...
          </div>
        ) : showRoleSelectionHint ? (
          <p className="py-1.5 text-center text-xs font-medium text-slate-600 sm:text-sm">
            上のカードから、いま相談したい役割を選んでください。入力はほぼタップだけで終わります。
          </p>
        ) : isCustomInputOpen && customInputConfig ? (
          <form
            onSubmit={onCustomInputSubmit}
            onKeyDown={handleFormKeyDown}
            className="space-y-2.5"
            noValidate
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="chat-custom-input"
                className="min-w-0 break-words text-sm font-bold text-slate-900"
              >
                {customInputConfig.label}
              </label>
              <span className="shrink-0 text-xs font-medium tabular-nums text-slate-600">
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
                className={`block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-0 ${theme.focusOutline} [@media(pointer:fine)]:text-sm`}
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
                className={`block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-0 ${theme.focusOutline} [@media(pointer:fine)]:text-sm`}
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

            <p className="text-xs text-slate-600">
              ※ 入力した内容は回答づくりのため外部の AI（Google
              Gemini）へ送られます。お名前や連絡先などの個人情報は書かないでください（Escキーで閉じられます）。
            </p>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onCloseCustomInput}
                className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline} sm:flex-none`}
              >
                選択肢に戻る
              </button>
              <button
                type="submit"
                className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-5 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.primaryBg} ${theme.primaryHoverBg} ${theme.focusOutline} sm:flex-none`}
              >
                送信する
              </button>
            </div>
          </form>
        ) : options.length === 0 ? (
          <p className="py-2 text-center text-sm text-slate-600">
            現在選べるシフトがありません。
          </p>
        ) : (
          <div className="space-y-2">
            {intakeProgress !== null && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums text-slate-600">
                      質問 {intakeProgress.current} / {intakeProgress.total}
                    </span>
                    <div
                      aria-hidden="true"
                      className="h-1.5 w-full max-w-44 overflow-hidden rounded-full bg-slate-200"
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ease-out motion-reduce:transition-none ${theme.progressFill}`}
                        style={{
                          width: `${Math.round((intakeProgress.current / intakeProgress.total) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {intakeQuestionCounts !== null &&
                      onChangeIntakeDepth !== undefined && (
                        <fieldset className="relative inline-flex items-center rounded-full border border-slate-200 bg-slate-100/90 p-0.5">
                          <legend className="sr-only">質問の詳しさ</legend>
                          <button
                            type="button"
                            aria-pressed={intakeDepth === "quick"}
                            onClick={() => onChangeIntakeDepth("quick")}
                            className={`inline-flex min-h-8 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${theme.focusOutline} ${
                              intakeDepth === "quick"
                                ? "bg-white text-slate-900 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            さくっと版（{intakeQuestionCounts.quick}問）
                          </button>
                          <button
                            type="button"
                            aria-pressed={intakeDepth === "detailed"}
                            onClick={() => onChangeIntakeDepth("detailed")}
                            className={`inline-flex min-h-8 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${theme.focusOutline} ${
                              intakeDepth === "detailed"
                                ? "bg-white text-slate-900 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            詳細版（{intakeQuestionCounts.detailed}問）
                          </button>
                        </fieldset>
                      )}

                    {canGoBack && (
                      <button
                        type="button"
                        onClick={onGoBack}
                        className={`inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline}`}
                      >
                        <ArrowLeftIcon className="h-3.5 w-3.5" />
                        <span>1つ戻る</span>
                      </button>
                    )}
                  </div>
                </div>

                {intakeProgress.current === 1 &&
                  intakeDepth === "detailed" &&
                  intakeQuestionCounts !== null &&
                  onChangeIntakeDepth !== undefined && (
                    <p className="text-[11px] text-slate-600">
                      手早く試したいときは「さくっと版（
                      {intakeQuestionCounts.quick}問）」に切り替えられます。
                    </p>
                  )}

                {summaryChips.length > 0 && (
                  <ul
                    aria-label="ここまでの選択内容"
                    className="dock-summary-chips flex items-center gap-1.5 overflow-x-auto pr-4 pb-0.5"
                  >
                    {summaryChips.map((chip) => (
                      <li key={chip.step} className="shrink-0">
                        {onJumpToStep ? (
                          <button
                            type="button"
                            onClick={() => onJumpToStep(chip.step)}
                            aria-label={`${chip.label}（タップして選び直す）`}
                            className={`inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-full border border-transparent px-2.5 py-1 text-xs font-medium transition-colors hover:border-slate-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.focusOutline} ${theme.iconBg} ${theme.accentBadgeText}`}
                          >
                            <span>{chip.label}</span>
                          </button>
                        ) : (
                          <span
                            className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${theme.iconBg} ${theme.accentBadgeText}`}
                          >
                            {chip.label}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div
              className={`relative -mx-1 p-1 ${
                useGrid
                  ? "dock-options-scroll grid grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2"
                  : useDeliveredStrip
                    ? "dock-summary-chips flex flex-nowrap gap-2 overflow-x-auto pb-1.5 sm:flex-wrap sm:overflow-visible sm:pb-1"
                    : "dock-options-scroll flex flex-wrap gap-2 overflow-y-auto"
              }`}
            >
              {mainOptions.map((option) => {
                const badgeTheme =
                  option.kind === "select_role"
                    ? getShiftTheme(option.roleId)
                    : theme;
                return (
                  <button
                    key={getOptionKey(option)}
                    type="button"
                    onClick={() => onSelectOption(option)}
                    className={getOptionButtonClass(
                      option,
                      useGrid,
                      useDeliveredStrip,
                      selectedRoleId,
                    )}
                  >
                    {option.kind === "copy_deliverable" &&
                      (copyStatus === "copied" ? (
                        <CheckIcon className="h-4 w-4 shrink-0" />
                      ) : (
                        <CopyIcon className="h-4 w-4 shrink-0" />
                      ))}
                    {(option.kind === "retry" ||
                      option.kind === "restart_role") && (
                      <RotateCcwIcon className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="min-w-0 break-words">{option.label}</span>
                    {option.kind === "select_role" && option.badge && (
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${
                          option.tone === "primary"
                            ? `${badgeTheme.accentBadgeBorder} ${badgeTheme.iconBg} ${badgeTheme.accentBadgeText}`
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {option.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {customInputOption && (
              <div className="pt-0.5">
                <button
                  ref={customTriggerRef}
                  type="button"
                  onClick={() => onSelectOption(customInputOption)}
                  className={`inline-flex min-h-11 w-full items-center justify-center break-words rounded-full border border-dashed border-slate-400 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-[0.98] motion-reduce:transition-none ${theme.focusOutline} sm:w-auto`}
                >
                  {customInputOption.label}
                </button>
              </div>
            )}

            {copyStatus === "copied" && step === "delivered" && (
              <p aria-live="polite" className="sr-only">
                コピーしました。
              </p>
            )}

            {copyStatus === "failed" && step === "delivered" && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                コピーできませんでした。
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
