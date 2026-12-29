import type { AiUsageSummary } from "./billing.ts";
import type { AppliedPrinciple } from "./knowledge-context.ts";

export type RunnerCategory = "middle_school" | "high_school" | "citizen";

export type TargetDistance =
  | "1500m"
  | "3000m"
  | "5000m"
  | "10km"
  | "half"
  | "full";

export type FatigueLevel = "low" | "moderate" | "high";

export type WorkoutIntensity = "rest" | "easy" | "steady" | "quality";

export interface RunningCoachRequest {
  readonly runnerCategory: RunnerCategory;
  readonly targetDistance: TargetDistance;
  readonly currentLevel: string;
  readonly weeklySessions: number;
  readonly fatigueLevel: FatigueLevel;
  readonly note: string;
}

export interface DailyWorkout {
  readonly day: string;
  readonly title: string;
  readonly detail: string;
  readonly intensity: WorkoutIntensity;
  readonly durationHint: string;
}

export interface RunningCoachPlan {
  readonly weeklyTheme: string;
  readonly weeklyMenu: readonly DailyWorkout[];
  readonly coachAdvice: string;
  readonly caution: string;
}

export type CoachGenerationMode = "ai" | "rule_based";

export interface RunningCoachResponse {
  readonly plan: RunningCoachPlan;
  readonly mode: CoachGenerationMode;
  readonly generatedAt: string;
  readonly appliedPrinciples?: readonly AppliedPrinciple[];
  readonly quotaExceeded?: boolean;
  readonly aiUsage?: AiUsageSummary;
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly errors: readonly string[] };

const VALID_CATEGORIES: readonly RunnerCategory[] = [
  "middle_school",
  "high_school",
  "citizen",
];

const VALID_DISTANCES: readonly TargetDistance[] = [
  "1500m",
  "3000m",
  "5000m",
  "10km",
  "half",
  "full",
];

const VALID_FATIGUE_LEVELS: readonly FatigueLevel[] = [
  "low",
  "moderate",
  "high",
];

const VALID_INTENSITIES: readonly WorkoutIntensity[] = [
  "rest",
  "easy",
  "steady",
  "quality",
];

const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"] as const;

export const MAX_CURRENT_LEVEL_LENGTH = 80;
export const MAX_NOTE_LENGTH = 300;
export const MIN_WEEKLY_SESSIONS = 2;
export const MAX_WEEKLY_SESSIONS = 6;

export const DEFAULT_RUNNING_COACH_REQUEST: RunningCoachRequest = {
  runnerCategory: "citizen",
  targetDistance: "10km",
  currentLevel: "10km 42分くらい（キロ4分15秒前後）",
  weeklySessions: 4,
  fatigueLevel: "moderate",
  note: "",
};

function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
): value is T {
  return typeof value === "string" && allowed.includes(value as T);
}

export function validateRunningCoachRequest(
  raw: unknown,
): ValidationResult<RunningCoachRequest> {
  if (typeof raw !== "object" || raw === null) {
    return {
      ok: false,
      errors: ["リクエスト形式が正しくありません。"],
    };
  }

  const record = raw as Record<string, unknown>;
  const errors: string[] = [];

  if (!isOneOf(record.runnerCategory, VALID_CATEGORIES)) {
    errors.push("ランナー区分を正しく選択してください。");
  }

  if (!isOneOf(record.targetDistance, VALID_DISTANCES)) {
    errors.push("目標種目・距離を正しく選択してください。");
  }

  const currentLevel =
    typeof record.currentLevel === "string" ? record.currentLevel.trim() : "";
  if (currentLevel.length === 0) {
    errors.push("現在の走力（タイムや普段のペース）を入力してください。");
  } else if (currentLevel.length > MAX_CURRENT_LEVEL_LENGTH) {
    errors.push(
      `現在の走力は${MAX_CURRENT_LEVEL_LENGTH}文字以内で入力してください。`,
    );
  }

  const weeklySessions = record.weeklySessions;
  if (
    typeof weeklySessions !== "number" ||
    !Number.isInteger(weeklySessions) ||
    weeklySessions < MIN_WEEKLY_SESSIONS ||
    weeklySessions > MAX_WEEKLY_SESSIONS
  ) {
    errors.push(
      `週の練習回数は${MIN_WEEKLY_SESSIONS}〜${MAX_WEEKLY_SESSIONS}回の整数で選択してください。`,
    );
  }

  if (!isOneOf(record.fatigueLevel, VALID_FATIGUE_LEVELS)) {
    errors.push("現在の疲労度を正しく選択してください。");
  }

  const note = typeof record.note === "string" ? record.note.trim() : "";
  if (note.length > MAX_NOTE_LENGTH) {
    errors.push(`ひとこと相談は${MAX_NOTE_LENGTH}文字以内で入力してください。`);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      runnerCategory: record.runnerCategory as RunnerCategory,
      targetDistance: record.targetDistance as TargetDistance,
      currentLevel,
      weeklySessions: weeklySessions as number,
      fatigueLevel: record.fatigueLevel as FatigueLevel,
      note,
    },
  };
}

export function isRunningCoachPlan(value: unknown): value is RunningCoachPlan {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  if (
    typeof record.weeklyTheme !== "string" ||
    record.weeklyTheme.trim().length === 0 ||
    record.weeklyTheme.length > 500 ||
    typeof record.coachAdvice !== "string" ||
    record.coachAdvice.trim().length === 0 ||
    record.coachAdvice.length > 2000 ||
    typeof record.caution !== "string" ||
    record.caution.trim().length === 0 ||
    record.caution.length > 2000 ||
    !Array.isArray(record.weeklyMenu) ||
    record.weeklyMenu.length !== 7
  ) {
    return false;
  }

  const seenDays = new Set<string>();
  return record.weeklyMenu.every((item) => {
    if (typeof item !== "object" || item === null) {
      return false;
    }
    const day = item as Record<string, unknown>;
    if (
      typeof day.day !== "string" ||
      day.day.trim().length === 0 ||
      day.day.length > 40 ||
      typeof day.title !== "string" ||
      day.title.trim().length === 0 ||
      day.title.length > 200 ||
      typeof day.detail !== "string" ||
      day.detail.trim().length === 0 ||
      day.detail.length > 1500 ||
      typeof day.durationHint !== "string" ||
      day.durationHint.trim().length === 0 ||
      day.durationHint.length > 120 ||
      !isOneOf(day.intensity, VALID_INTENSITIES)
    ) {
      return false;
    }
    const dayKey = day.day.trim();
    if (seenDays.has(dayKey)) {
      return false;
    }
    seenDays.add(dayKey);
    return true;
  });
}

function getTrainingDayIndices(sessions: number): ReadonlySet<number> {
  switch (sessions) {
    case 2:
      return new Set([2, 5]);
    case 3:
      return new Set([1, 3, 5]);
    case 4:
      return new Set([1, 2, 4, 5]);
    case 5:
      return new Set([1, 2, 3, 5, 6]);
    default:
      return new Set([0, 1, 2, 3, 4, 5]);
  }
}

function getQualityWorkout(input: RunningCoachRequest): {
  readonly title: string;
  readonly detail: string;
  readonly durationHint: string;
} {
  if (input.runnerCategory === "middle_school") {
    return {
      title: "動きづくり + 余裕を持った変化走",
      detail:
        "ドリルと流し3本のあと、200m快調走＋200mジョグを6〜8本。苦しくなる一歩手前で止めて、フォームの軽さを保ちます。",
      durationHint: "約40分",
    };
  }

  if (input.targetDistance === "1500m" || input.targetDistance === "3000m") {
    return {
      title: "45/15 インターバル（余裕残し）",
      detail:
        "45秒快調走＋15秒ジョグを8〜10本。呼吸が乱れ切る前に終え、リズムと接地感覚を揃えます。",
      durationHint: "約45分",
    };
  }

  if (input.targetDistance === "half" || input.targetDistance === "full") {
    return {
      title: "快適ペースのクルーズ走",
      detail:
        "会話がギリギリできるくらいの閾値手前ペースで15〜20分。ラストに余力を残して終えます。",
      durationHint: "約50分",
    };
  }

  return {
    title: "リズム重視のテンポ走 / 変化走",
    detail:
      "アップジョグ後に、目標ペースより少し余裕のあるペースで10〜15分（または1000m×3本・つなぎ長め）。出し切らず8割で終了します。",
    durationHint: "約45分",
  };
}

export function buildRuleBasedRunningPlan(
  input: RunningCoachRequest,
): RunningCoachPlan {
  const activeIndices = getTrainingDayIndices(input.weeklySessions);
  const qualitySlot = input.fatigueLevel === "high" ? -1 : 5;
  const steadySlot =
    input.fatigueLevel === "low" && input.weeklySessions >= 4 ? 2 : -1;
  const qualityWorkout = getQualityWorkout(input);

  const weeklyMenu: DailyWorkout[] = WEEKDAYS.map((day, index) => {
    if (!activeIndices.has(index)) {
      return {
        day,
        title: "完全休養 or 軽いストレッチ",
        detail:
          "走らずに足と神経を回復させる日。お風呂上がりの股関節ストレッチだけで十分です。",
        intensity: "rest",
        durationHint: "10分（任意）",
      };
    }

    if (index === qualitySlot) {
      return {
        day,
        title: qualityWorkout.title,
        detail: qualityWorkout.detail,
        intensity: "quality",
        durationHint: qualityWorkout.durationHint,
      };
    }

    if (index === steadySlot) {
      return {
        day,
        title: "気持ちよく上げるビルドアップジョグ",
        detail:
          "前半はゆっくり入り、ラスト10分だけ自然にペースが上がる感覚で。フォームが崩れたらすぐ落とします。",
        intensity: "steady",
        durationHint:
          input.runnerCategory === "middle_school" ? "約35分" : "約45分",
      };
    }

    return {
      day,
      title:
        input.fatigueLevel === "high"
          ? "回復ジョグ（会話できるペース）"
          : "基礎ジョグ + 流し2〜3本",
      detail:
        input.fatigueLevel === "high"
          ? "時計は見すぎず、呼吸がラクなペースで短めに。走り終えたときに『もう少し走れそう』がベストです。"
          : "会話できるペースでリズムよく走り、最後に気持ちよく80mの流しを入れて動きを整えます。",
      intensity: "easy",
      durationHint:
        input.fatigueLevel === "high"
          ? "20〜30分"
          : input.runnerCategory === "middle_school"
            ? "30分前後"
            : "35〜45分",
    };
  });

  const weeklyTheme =
    input.fatigueLevel === "high"
      ? "まずは疲労を抜いて、走る楽しさを取り戻す回復の1週間"
      : input.runnerCategory === "middle_school"
        ? "追い込みすぎず、動きの軽さと『また走りたい』を積む1週間"
        : `${input.targetDistance}に向けて、余力を残しながら継続リズムを作る1週間`;

  const noteLine =
    input.note.length > 0
      ? `「${input.note}」という点も踏まえて、`
      : "今の走力と練習頻度をベースに、";

  const coachAdvice =
    input.fatigueLevel === "high"
      ? `${noteLine}今週はあえてポイント練習を外しました。疲れているときに無理にこなすより、一度しっかり抜いた方が来週以降の伸びが大きくなります。本数や時間は当日の脚の軽さで減らして大丈夫です。`
      : `${noteLine}メイン練習は週1回に絞り、残りは気持ちよくつなぐ構成にしています。毎回100点を目指すより、80点で楽しく続けられる方が長い目で見て確実にタイムが伸びます。`;

  const caution =
    input.runnerCategory === "middle_school"
      ? "成長期は痛みが出やすいので、すね・膝・かかとに違和感がある日は迷わずジョグを短縮または休養に切り替えてください。"
      : "睡眠不足や張りがある日は、設定ペースにこだわらずジョグに落としてOKです。練習の消化率より『ケガなく来週につなぐこと』を最優先にしてください。";

  return {
    weeklyTheme,
    weeklyMenu,
    coachAdvice,
    caution,
  };
}

export function formatPlanAsText(
  input: RunningCoachRequest | null,
  plan: RunningCoachPlan,
): string {
  const lines = [
    "【レンタルたっちゃん｜陸上コーチ週間メニュー】",
    `テーマ: ${plan.weeklyTheme}`,
    ...(input !== null
      ? [
          `条件: ${input.targetDistance} / 週${input.weeklySessions}回 / 走力: ${input.currentLevel}`,
        ]
      : []),
    "",
    "■ 1週間のメニュー",
    ...plan.weeklyMenu.map(
      (item) =>
        `- ${item.day}: ${item.title}（${item.durationHint}）\n  ${item.detail}`,
    ),
    "",
    "■ たっちゃんの一言",
    plan.coachAdvice,
    "",
    "■ 注意点",
    plan.caution,
  ];
  return lines.join("\n");
}
