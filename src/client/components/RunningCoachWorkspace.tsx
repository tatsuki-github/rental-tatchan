import { type FormEvent, useState } from "react";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  type FatigueLevel,
  MAX_CURRENT_LEVEL_LENGTH,
  MAX_NOTE_LENGTH,
  type RunnerCategory,
  type RunningCoachRequest,
  type RunningCoachResponse,
  type TargetDistance,
  type WorkoutIntensity,
  formatPlanAsText,
  validateRunningCoachRequest,
} from "../../shared/running-coach.ts";

interface RunningCoachWorkspaceProps {
  readonly onClose: () => void;
}

interface SelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

const CATEGORY_OPTIONS: readonly SelectOption<RunnerCategory>[] = [
  { value: "middle_school", label: "中学生" },
  { value: "high_school", label: "高校生" },
  { value: "citizen", label: "市民ランナー" },
];

const DISTANCE_OPTIONS: readonly SelectOption<TargetDistance>[] = [
  { value: "1500m", label: "1500m" },
  { value: "3000m", label: "3000m" },
  { value: "5000m", label: "5000m" },
  { value: "10km", label: "10km" },
  { value: "half", label: "ハーフ" },
  { value: "full", label: "フル" },
];

const SESSION_OPTIONS = [2, 3, 4, 5, 6] as const;

const FATIGUE_OPTIONS: readonly SelectOption<FatigueLevel>[] = [
  { value: "low", label: "余裕あり" },
  { value: "moderate", label: "ふつう" },
  { value: "high", label: "疲れ気味" },
];

const INTENSITY_STYLES: Record<
  WorkoutIntensity,
  { readonly label: string; readonly badgeClass: string }
> = {
  rest: {
    label: "休養",
    badgeClass: "border-stone-200 bg-stone-100 text-stone-700",
  },
  easy: {
    label: "ジョグ",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  steady: {
    label: "ビルドアップ",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
  },
  quality: {
    label: "ポイント",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
  },
};

type WorkspaceStatus = "idle" | "loading" | "error" | "delivered";
type CopyState = "idle" | "copied" | "failed";

interface ApiErrorBody {
  readonly error?: {
    readonly message?: string;
    readonly details?: readonly string[];
  };
}

export function RunningCoachWorkspace({ onClose }: RunningCoachWorkspaceProps) {
  const [form, setForm] = useState<RunningCoachRequest>(
    DEFAULT_RUNNING_COACH_REQUEST,
  );
  const [status, setStatus] = useState<WorkspaceStatus>("idle");
  const [errorMessages, setErrorMessages] = useState<readonly string[]>([]);
  const [response, setResponse] = useState<RunningCoachResponse | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "loading") {
      return;
    }

    const validation = validateRunningCoachRequest(form);
    if (!validation.ok) {
      setErrorMessages(validation.errors);
      setStatus("error");
      return;
    }

    setStatus("loading");
    setErrorMessages([]);
    setCopyState("idle");

    try {
      const res = await fetch("/api/shifts/running-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      if (!res.ok) {
        const rawErr: unknown = await res.json().catch(() => null);
        const errBody = rawErr as ApiErrorBody | null;
        const details = errBody?.error?.details;
        if (Array.isArray(details) && details.length > 0) {
          setErrorMessages(details);
        } else {
          setErrorMessages([
            errBody?.error?.message ??
              "メニューの作成に失敗しました。少し時間をおいてお試しください。",
          ]);
        }
        setStatus("error");
        return;
      }

      const data = (await res.json()) as RunningCoachResponse;
      setResponse(data);
      setStatus("delivered");
    } catch {
      setErrorMessages([
        "通信エラーが発生しました。ネットワーク状態を確認して再度お試しください。",
      ]);
      setStatus("error");
    }
  };

  const handleCopy = async () => {
    if (!response) {
      return;
    }
    try {
      const text = formatPlanAsText(form, response.plan);
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  const handleResetToForm = () => {
    setStatus("idle");
    setErrorMessages([]);
    setCopyState("idle");
  };

  return (
    <section
      aria-label="陸上コーチのたっちゃん 相談ワークスペース"
      className="mt-6 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-emerald-700">
            シフト出勤中｜陸上コーチのたっちゃん
          </p>
          <h2 className="mt-1 text-xl font-bold text-stone-900">
            追い込みすぎず、長く伸ばす週間メニューを作ります
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            今の走力と疲労度を教えてもらえれば、たっちゃん流の1週間プランを納品します。
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          閉じる
        </button>
      </div>

      {status === "delivered" && response ? (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-emerald-800">
                  たっちゃんからの週間メニュー納品書
                </span>
                <span className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                  {response.mode === "ai"
                    ? "AI生成（たっちゃん監修）"
                    : "たっちゃん基準エンジン"}
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-stone-900">
                {response.plan.weeklyTheme}
              </p>
            </div>
          </div>

          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {response.plan.weeklyMenu.map((item) => {
              const style = INTENSITY_STYLES[item.intensity];
              return (
                <li
                  key={item.day}
                  className="flex flex-col rounded-xl border border-stone-200 bg-stone-50/60 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-xs font-bold text-white">
                        {item.day}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badgeClass}`}
                      >
                        {style.label}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-stone-500">
                      {item.durationHint}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-stone-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                    {item.detail}
                  </p>
                </li>
              );
            })}
          </ol>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <h3 className="text-xs font-bold text-emerald-900">
                たっちゃんからの一言アドバイス
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-800">
                {response.plan.coachAdvice}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <h3 className="text-xs font-bold text-amber-900">
                ケガ・疲労を防ぐ注意点
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-800">
                {response.plan.caution}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-stone-200 pt-4">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              {copyState === "copied" ? "コピーしました" : "メニューをコピー"}
            </button>
            <button
              type="button"
              onClick={handleResetToForm}
              className="inline-flex min-h-11 items-center rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              条件を変えて再相談
            </button>
            {copyState === "failed" && (
              <span className="text-xs text-rose-700">
                クリップボードへのコピーに失敗しました。
              </span>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-6" noValidate>
          <fieldset>
            <legend className="text-sm font-bold text-stone-900">
              1. ランナー区分
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((option) => {
                const isSelected = form.runnerCategory === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        runnerCategory: option.value,
                      }))
                    }
                    className={`inline-flex min-h-11 items-center rounded-xl border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      isSelected
                        ? "border-emerald-700 bg-emerald-700 text-white"
                        : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-bold text-stone-900">
              2. 目標種目・距離
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {DISTANCE_OPTIONS.map((option) => {
                const isSelected = form.targetDistance === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        targetDistance: option.value,
                      }))
                    }
                    className={`inline-flex min-h-11 items-center rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      isSelected
                        ? "border-emerald-700 bg-emerald-700 text-white"
                        : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="current-level"
              className="block text-sm font-bold text-stone-900"
            >
              3. 現在の走力（タイムや普段のペース）
            </label>
            <input
              id="current-level"
              name="currentLevel"
              type="text"
              value={form.currentLevel}
              maxLength={MAX_CURRENT_LEVEL_LENGTH}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  currentLevel: event.target.value,
                }))
              }
              placeholder="例: 3000m 10分30秒 / 普段ジョグはキロ5分30秒"
              className="mt-2 block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <fieldset>
              <legend className="text-sm font-bold text-stone-900">
                4. 週の練習回数
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {SESSION_OPTIONS.map((count) => {
                  const isSelected = form.weeklySessions === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          weeklySessions: count,
                        }))
                      }
                      className={`inline-flex min-h-11 items-center rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                        isSelected
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      週{count}回
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-bold text-stone-900">
                5. 今の疲労度
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {FATIGUE_OPTIONS.map((option) => {
                  const isSelected = form.fatigueLevel === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          fatigueLevel: option.value,
                        }))
                      }
                      className={`inline-flex min-h-11 items-center rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                        isSelected
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="coach-note"
                className="block text-sm font-bold text-stone-900"
              >
                6. ひとこと相談（任意）
              </label>
              <span className="text-xs text-stone-500">
                {form.note.length}/{MAX_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="coach-note"
              name="note"
              rows={3}
              value={form.note}
              maxLength={MAX_NOTE_LENGTH}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  note: event.target.value,
                }))
              }
              placeholder="例: 2週間後に記録会がある / 最近ふくらはぎが少し張り気味"
              className="mt-2 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {status === "error" && errorMessages.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            >
              <ul className="list-disc space-y-1 pl-5">
                {errorMessages.map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
            <p className="text-xs text-stone-500">
              ※
              医療診断ではありません。痛みがある場合は休養・受診を優先してください。
            </p>
            <button
              type="submit"
              disabled={status === "loading"}
              className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              {status === "loading"
                ? "メニューを作成中..."
                : "週間メニューを依頼する"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
