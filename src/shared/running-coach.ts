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

export type RaceTimeline =
  | "race_week"
  | "two_to_four_weeks"
  | "one_to_three_months"
  | "none";

export type DiscomfortArea =
  | "none"
  | "calf_achilles"
  | "shin"
  | "knee_thigh"
  | "foot_sole"
  | "sleep_systemic";

export type TrainingEnv = "road" | "track" | "park_turf" | "short_time";

export type FocusChallenge =
  | "late_fade"
  | "speed"
  | "heavy_legs"
  | "consistency"
  | "return_from_injury";

export type WeeklyMileage =
  | "under_20"
  | "20_to_40"
  | "40_to_60"
  | "60_to_90"
  | "over_90"
  | "unknown";

export type QualitySessionsPerWeek = 0 | 1 | 2 | 3;

export type QualityMix =
  | "funnel_auto"
  | "both_fast_slow"
  | "speed_focus"
  | "endurance_long"
  | "tempo_cruise";

export type PreferredSchedule = "weekend_long" | "weekday_even" | "midweek_key";

export type WorkoutIntensity = "rest" | "easy" | "steady" | "quality";

export interface RunningCoachRequest {
  readonly runnerCategory: RunnerCategory;
  readonly targetDistance: TargetDistance;
  readonly currentLevel: string;
  readonly seasonBest?: string;
  readonly weeklyMileage?: WeeklyMileage;
  readonly weeklySessions: number;
  readonly preferredSchedule?: PreferredSchedule;
  readonly qualitySessionsPerWeek?: QualitySessionsPerWeek;
  readonly qualityMix?: QualityMix;
  readonly fatigueLevel: FatigueLevel;
  readonly raceTimeline?: RaceTimeline;
  readonly discomfortArea?: DiscomfortArea;
  readonly trainingEnv?: TrainingEnv;
  readonly focusChallenge?: FocusChallenge;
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
  readonly paceGuide?: string;
  readonly priorityRule?: string;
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

const VALID_RACE_TIMELINES: readonly RaceTimeline[] = [
  "race_week",
  "two_to_four_weeks",
  "one_to_three_months",
  "none",
];

const VALID_DISCOMFORT_AREAS: readonly DiscomfortArea[] = [
  "none",
  "calf_achilles",
  "shin",
  "knee_thigh",
  "foot_sole",
  "sleep_systemic",
];

const VALID_TRAINING_ENVS: readonly TrainingEnv[] = [
  "road",
  "track",
  "park_turf",
  "short_time",
];

const VALID_FOCUS_CHALLENGES: readonly FocusChallenge[] = [
  "late_fade",
  "speed",
  "heavy_legs",
  "consistency",
  "return_from_injury",
];

const VALID_WEEKLY_MILEAGES: readonly WeeklyMileage[] = [
  "under_20",
  "20_to_40",
  "40_to_60",
  "60_to_90",
  "over_90",
  "unknown",
];

export const WEEKLY_MILEAGE_LABELS: Readonly<Record<WeeklyMileage, string>> = {
  under_20: "20km未満",
  "20_to_40": "20〜40km",
  "40_to_60": "40〜60km",
  "60_to_90": "60〜90km",
  over_90: "90km以上",
  unknown: "分からない・計っていない",
};

export const MAX_SEASON_BEST_LENGTH = 60;

const VALID_QUALITY_MIXES: readonly QualityMix[] = [
  "funnel_auto",
  "both_fast_slow",
  "speed_focus",
  "endurance_long",
  "tempo_cruise",
];

export const QUALITY_SESSIONS_LABELS: Readonly<
  Record<QualitySessionsPerWeek, string>
> = {
  0: "0回（ジョグ・回復だけ）",
  1: "週1回（まずは無理なく）",
  2: "週2回（速め＋遅め/ロング）",
  3: "週3回（しっかり積む）",
};

export const QUALITY_MIX_LABELS: Readonly<Record<QualityMix, string>> = {
  funnel_auto: "時期・距離でおまかせ（ピーキングファネル）",
  both_fast_slow: "速い刺激＋遅い持続/ロングの両方",
  speed_focus: "インターバル寄り（400m / 1000m 等）",
  endurance_long: "変化走・ロングラン寄り",
  tempo_cruise: "閾値・クルーズ寄り（1200m〜2000m 等）",
};

const VALID_PREFERRED_SCHEDULES: readonly PreferredSchedule[] = [
  "weekend_long",
  "weekday_even",
  "midweek_key",
];

export const PREFERRED_SCHEDULE_LABELS: Readonly<
  Record<PreferredSchedule, string>
> = {
  weekend_long: "週末（土・日）にロング・メインを置く",
  weekday_even: "平日と週末にバランスよく均等配置",
  midweek_key: "水曜など週半ばにポイント練習を置く",
};

export const RACE_TIMELINE_LABELS: Readonly<Record<RaceTimeline, string>> = {
  race_week: "直前（1週間以内・調整週）",
  two_to_four_weeks: "もうすぐ（2〜4週間後・仕上げ）",
  one_to_three_months: "1〜3か月先（積み上げ期）",
  none: "予定なし（習慣・基礎づくり）",
};

export const DISCOMFORT_AREA_LABELS: Readonly<Record<DiscomfortArea, string>> =
  {
    none: "特になし",
    calf_achilles: "ふくらはぎ・アキレス腱",
    shin: "すね（シンスプリント気味）",
    knee_thigh: "膝・もも",
    foot_sole: "かかと・足裏",
    sleep_systemic: "睡眠不足・全身のだるさ",
  };

export const TRAINING_ENV_LABELS: Readonly<Record<TrainingEnv, string>> = {
  road: "ロード中心",
  track: "トラックが使える",
  park_turf: "公園・芝・不整地",
  short_time: "1回30分以内の時短",
};

export const FOCUS_CHALLENGE_LABELS: Readonly<Record<FocusChallenge, string>> =
  {
    late_fade: "後半失速・粘り不足",
    speed: "スピード不足・キレ",
    heavy_legs: "距離を踏むと脚が重い",
    consistency: "続けるリズムを作りたい",
    return_from_injury: "ケガ・ブランクからの復帰",
  };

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

  let raceTimeline: RaceTimeline | undefined;
  if (record.raceTimeline !== undefined) {
    if (!isOneOf(record.raceTimeline, VALID_RACE_TIMELINES)) {
      errors.push("目標レースまでの時期を正しく選択してください。");
    } else {
      raceTimeline = record.raceTimeline;
    }
  }

  let discomfortArea: DiscomfortArea | undefined;
  if (record.discomfortArea !== undefined) {
    if (!isOneOf(record.discomfortArea, VALID_DISCOMFORT_AREAS)) {
      errors.push("違和感・痛みの部位を正しく選択してください。");
    } else {
      discomfortArea = record.discomfortArea;
    }
  }

  let trainingEnv: TrainingEnv | undefined;
  if (record.trainingEnv !== undefined) {
    if (!isOneOf(record.trainingEnv, VALID_TRAINING_ENVS)) {
      errors.push("練習環境を正しく選択してください。");
    } else {
      trainingEnv = record.trainingEnv;
    }
  }

  let focusChallenge: FocusChallenge | undefined;
  if (record.focusChallenge !== undefined) {
    if (!isOneOf(record.focusChallenge, VALID_FOCUS_CHALLENGES)) {
      errors.push("今のいちばんの課題を正しく選択してください。");
    } else {
      focusChallenge = record.focusChallenge;
    }
  }

  let weeklyMileage: WeeklyMileage | undefined;
  if (record.weeklyMileage !== undefined) {
    if (!isOneOf(record.weeklyMileage, VALID_WEEKLY_MILEAGES)) {
      errors.push("毎週の走行距離を正しく選択してください。");
    } else {
      weeklyMileage = record.weeklyMileage;
    }
  }

  let seasonBest: string | undefined;
  if (record.seasonBest !== undefined) {
    if (typeof record.seasonBest !== "string") {
      errors.push("シーズンベストは文字列で入力してください。");
    } else {
      const trimmed = record.seasonBest.trim();
      if (trimmed.length > MAX_SEASON_BEST_LENGTH) {
        errors.push(
          `シーズンベストは${MAX_SEASON_BEST_LENGTH}文字以内で入力してください。`,
        );
      } else {
        seasonBest = trimmed;
      }
    }
  }

  let qualitySessionsPerWeek: QualitySessionsPerWeek | undefined;
  if (record.qualitySessionsPerWeek !== undefined) {
    const q = record.qualitySessionsPerWeek;
    if (typeof q !== "number" || !Number.isInteger(q) || q < 0 || q > 3) {
      errors.push("ポイント練習の回数は0〜3回の整数で選択してください。");
    } else {
      qualitySessionsPerWeek = q as QualitySessionsPerWeek;
    }
  }

  let qualityMix: QualityMix | undefined;
  if (record.qualityMix !== undefined) {
    if (!isOneOf(record.qualityMix, VALID_QUALITY_MIXES)) {
      errors.push("ポイント練習の内訳を正しく選択してください。");
    } else {
      qualityMix = record.qualityMix;
    }
  }

  let preferredSchedule: PreferredSchedule | undefined;
  if (record.preferredSchedule !== undefined) {
    if (!isOneOf(record.preferredSchedule, VALID_PREFERRED_SCHEDULES)) {
      errors.push("走る曜日リズムを正しく選択してください。");
    } else {
      preferredSchedule = record.preferredSchedule;
    }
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
      ...(seasonBest !== undefined ? { seasonBest } : {}),
      ...(weeklyMileage !== undefined ? { weeklyMileage } : {}),
      weeklySessions: weeklySessions as number,
      ...(preferredSchedule !== undefined ? { preferredSchedule } : {}),
      ...(qualitySessionsPerWeek !== undefined
        ? { qualitySessionsPerWeek }
        : {}),
      ...(qualityMix !== undefined ? { qualityMix } : {}),
      fatigueLevel: record.fatigueLevel as FatigueLevel,
      ...(raceTimeline !== undefined ? { raceTimeline } : {}),
      ...(discomfortArea !== undefined ? { discomfortArea } : {}),
      ...(trainingEnv !== undefined ? { trainingEnv } : {}),
      ...(focusChallenge !== undefined ? { focusChallenge } : {}),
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
    (record.paceGuide !== undefined &&
      (typeof record.paceGuide !== "string" ||
        record.paceGuide.trim().length === 0 ||
        record.paceGuide.length > 500)) ||
    (record.priorityRule !== undefined &&
      (typeof record.priorityRule !== "string" ||
        record.priorityRule.trim().length === 0 ||
        record.priorityRule.length > 500)) ||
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

function formatDurationWithDistance(
  durationHint: string,
  basePaceSecPerKm: number | null,
  intensity: WorkoutIntensity,
): string {
  if (
    basePaceSecPerKm === null ||
    intensity === "rest" ||
    durationHint.includes("km") ||
    durationHint.includes("本番")
  ) {
    return durationHint;
  }
  const paceOffset =
    intensity === "easy" ? 68 : intensity === "steady" ? 30 : 12;
  const avgPace = basePaceSecPerKm + paceOffset;
  const rangeMatch = durationHint.match(/(\d{2,3})\s*[〜~]\s*(\d{2,3})\s*分/);
  if (rangeMatch?.[1] && rangeMatch[2]) {
    const minKm = Math.max(
      1,
      Math.round((Number(rangeMatch[1]) * 60) / avgPace),
    );
    const maxKm = Math.max(
      minKm,
      Math.round((Number(rangeMatch[2]) * 60) / avgPace),
    );
    return minKm === maxKm
      ? `${durationHint}（約${minKm}km）`
      : `${durationHint}（約${minKm}〜${maxKm}km）`;
  }
  const singleMatch = durationHint.match(/(\d{2,3})\s*分/);
  if (singleMatch?.[1]) {
    const km = Math.max(1, Math.round((Number(singleMatch[1]) * 60) / avgPace));
    return `${durationHint}（約${km}km）`;
  }
  return durationHint;
}

function getTrainingDayIndices(
  sessions: number,
  schedule: PreferredSchedule = "weekend_long",
): ReadonlySet<number> {
  if (schedule === "midweek_key") {
    switch (sessions) {
      case 2:
        return new Set([2, 5]);
      case 3:
        return new Set([0, 2, 5]);
      case 4:
        return new Set([0, 2, 4, 6]);
      case 5:
        return new Set([0, 2, 3, 5, 6]);
      default:
        return new Set([0, 1, 2, 3, 4, 5]);
    }
  }
  if (schedule === "weekday_even") {
    switch (sessions) {
      case 2:
        return new Set([1, 4]);
      case 3:
        return new Set([0, 2, 4]);
      case 4:
        return new Set([0, 2, 4, 6]);
      case 5:
        return new Set([0, 1, 3, 4, 6]);
      default:
        return new Set([0, 1, 2, 3, 4, 6]);
    }
  }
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

function formatPace(secondsPerKm: number): string {
  const rounded = Math.round(secondsPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function parseSecondsFromDuration(
  hoursRaw: string | undefined,
  minsRaw: string,
  secsRaw: string | undefined,
): number {
  const hours = hoursRaw ? Number(hoursRaw) : 0;
  const mins = Number(minsRaw);
  const secs = secsRaw ? Number(secsRaw) : 0;
  return hours * 3600 + mins * 60 + secs;
}

function extractRacePaceSecondsPerKm(
  currentLevel: string,
  targetDistance: TargetDistance,
): number | null {
  const normalized = currentLevel.normalize("NFKC").toLowerCase();

  // Direct pace like "キロ4分15秒" / "4分30秒/km" / "4:45/km"
  const paceColon = normalized.match(/(\d):(\d{2})\s*\/\s*km/);
  if (paceColon) {
    const secs = Number(paceColon[1]) * 60 + Number(paceColon[2]);
    if (secs >= 150 && secs <= 540) {
      return secs;
    }
  }
  const paceKiro = normalized.match(/キロ\s*(\d)\s*分(?:\s*(\d{1,2})\s*秒)?/);
  if (paceKiro) {
    const secs =
      Number(paceKiro[1]) * 60 + (paceKiro[2] ? Number(paceKiro[2]) : 0);
    if (secs >= 150 && secs <= 540) {
      return secs;
    }
  }

  // Distance in km inferred from text first, otherwise targetDistance
  const distanceKm = normalized.includes("1500")
    ? 1.5
    : normalized.includes("3000")
      ? 3
      : normalized.includes("5000")
        ? 5
        : normalized.includes("10km") || normalized.includes("10k")
          ? 10
          : normalized.includes("ハーフ") || normalized.includes("half")
            ? 21.0975
            : normalized.includes("フル") || normalized.includes("full")
              ? 42.195
              : targetDistance === "1500m"
                ? 1.5
                : targetDistance === "3000m"
                  ? 3
                  : targetDistance === "5000m"
                    ? 5
                    : targetDistance === "10km"
                      ? 10
                      : targetDistance === "half"
                        ? 21.0975
                        : 42.195;

  // Range like "42〜48分" -> midpoint
  const rangeMin = normalized.match(/(\d{1,3})\s*[〜~ー-]\s*(\d{1,3})\s*分/);
  if (rangeMin) {
    const midSecs = ((Number(rangeMin[1]) + Number(rangeMin[2])) / 2) * 60;
    const perKm = midSecs / distanceKm;
    if (perKm >= 150 && perKm <= 540) {
      return perKm;
    }
  }

  // Hours + minutes like "3時間30分" / "1時間45分"
  const hmMatch = normalized.match(/(\d)\s*時間\s*(\d{1,2})\s*分/);
  if (hmMatch?.[1] && hmMatch[2]) {
    const totalSecs = parseSecondsFromDuration(hmMatch[1], hmMatch[2], "0");
    const perKm = totalSecs / distanceKm;
    if (perKm >= 150 && perKm <= 540) {
      return perKm;
    }
  }

  // Minutes (+ seconds) like "17分30秒" / "42分"
  const msMatch = normalized.match(/(\d{1,3})\s*分(?:\s*(\d{1,2})\s*秒)?/);
  if (msMatch?.[1]) {
    const totalSecs = parseSecondsFromDuration(
      undefined,
      msMatch[1],
      msMatch[2],
    );
    const perKm = totalSecs / distanceKm;
    if (perKm >= 150 && perKm <= 540) {
      return perKm;
    }
  }

  return null;
}

export function estimatePaceGuide(
  currentLevel: string,
  targetDistance: TargetDistance,
  seasonBest?: string,
): string {
  const trimmedBest = seasonBest?.trim() ?? "";
  const bestPace =
    trimmedBest.length > 0
      ? extractRacePaceSecondsPerKm(trimmedBest, targetDistance)
      : null;
  const basePace =
    bestPace ?? extractRacePaceSecondsPerKm(currentLevel, targetDistance);
  if (basePace === null) {
    return "目安: ジョグは会話できる余裕ペース（息が上がらない強度）／ しっかり練習も8割の余力を残す感覚で。";
  }
  const sourceLabel = bestPace !== null ? "シーズンベスト基準" : "現在走力基準";
  const jogLow = basePace + 55;
  const jogHigh = basePace + 80;
  const longLow = basePace + 25;
  const longHigh = basePace + 45;
  const steadyLow = basePace + 12;
  const steadyHigh = basePace + 25;
  const raceSpecificLow = Math.max(150, basePace - 3);
  const raceSpecificHigh = basePace + 5;
  const interval1000Low = Math.max(150, basePace - 12);
  const interval1000High = Math.max(158, basePace - 3);
  const rep400Low = Math.max(58, (basePace - 18) * 0.4);
  const rep400High = Math.max(62, (basePace - 8) * 0.4);
  return `目安ペース（${sourceLabel}）: ジョグ ${formatPace(jogLow)}〜${formatPace(jogHigh)}/km ｜ ロングラン ${formatPace(longLow)}〜${formatPace(longHigh)}/km ｜ 変化走・時間走 ${formatPace(steadyLow)}〜${formatPace(steadyHigh)}/km ｜ RP付近(1200〜2000m) ${formatPace(raceSpecificLow)}〜${formatPace(raceSpecificHigh)}/km ｜ 1000m ${formatPace(interval1000Low)}〜${formatPace(interval1000High)}/km ｜ 400m ${Math.round(rep400Low)}〜${Math.round(rep400High)}秒`;
}

const DISCOMFORT_GUIDANCE: Readonly<
  Record<
    Exclude<DiscomfortArea, "none">,
    { readonly label: string; readonly caution: string; readonly alt: string }
  >
> = {
  calf_achilles: {
    label: "ふくらはぎ・アキレス腱",
    caution:
      "ふくらはぎ・アキレス腱に張りがある週は、スピード練習と急な坂ダッシュを外します。朝起きて最初の一歩が痛む場合は走らず休養・受診を優先してください。",
    alt: "走り出しで強い張りがあれば、エアロバイクや平地のウォーキング20分へ切り替えましょう。",
  },
  shin: {
    label: "すね",
    caution:
      "すねの痛み（シンスプリント気味）は硬い路面での反復衝撃で悪化しやすいです。押して一点が強く痛む場合は無理せず休養し、専門機関に相談してください。",
    alt: "アスファルトを避け、芝生・公園の柔らかい面またはバイク・水泳に置き換えるのが安全です。",
  },
  knee_thigh: {
    label: "膝・もも",
    caution:
      "膝やももに違和感があるときは、下り坂と大股のスピード練習を控えてストライドを小さめに保ちます。階段で痛む場合はジョグも中止しましょう。",
    alt: "股関節・お尻まわりの軽い補強と平地ウォーキング20〜30分へ切り替えて様子を見ます。",
  },
  foot_sole: {
    label: "かかと・足裏",
    caution:
      "かかと・足裏に張りがあるときはクッションの減ったシューズを避け、硬い路面での高速走は外します。起床時の痛みが続くなら受診を優先してください。",
    alt: "柔らかい芝のジョグか、衝撃の少ないエアロバイク・タオルギャザー等の軽ケアに切り替えましょう。",
  },
  sleep_systemic: {
    label: "睡眠不足・だるさ",
    caution:
      "睡眠不足や全身のだるさが強い週は、練習を足しても回復が追いつきません。走る時間より睡眠時間を30分確保することを優先してください。",
    alt: "15〜20分の軽い散歩か完全休養に切り替え、抜けた翌週から元の流れへ戻しましょう。",
  },
};

function getEnvDetailSuffix(env: TrainingEnv): string {
  switch (env) {
    case "track":
      return "400mトラックを活用して、ラップや接地リズムを一定に揃えます。";
    case "park_turf":
      return "公園の芝生や柔らかい路面を使い、脚への衝撃を抑えながら動きを整えます。";
    case "short_time":
      return "1回25〜30分以内で完結するよう、アップを含めてコンパクトにまとめます。";
    case "road":
      return "ロードの起伏や信号に合わせて、時計に縛られず当日の呼吸感で調整します。";
  }
}

interface WorkoutCard {
  readonly title: string;
  readonly detail: string;
  readonly durationHint: string;
  readonly intensity: "steady" | "quality";
}

function getFunnelWorkouts(
  input: RunningCoachRequest,
  raceTimeline: RaceTimeline,
  env: TrainingEnv,
  weeklyMileage: WeeklyMileage,
): {
  readonly fast: WorkoutCard;
  readonly specific: WorkoutCard;
  readonly slowOrLong: WorkoutCard;
} {
  const short = env === "short_time";
  const isMs = input.runnerCategory === "middle_school";
  const envNote =
    env === "track"
      ? "（トラック）"
      : env === "park_turf"
        ? "（芝・公園）"
        : "";
  const isPeakPhase = raceTimeline === "two_to_four_weeks";
  const isHighVol = weeklyMileage === "60_to_90" || weeklyMileage === "over_90";
  const isLowVol = weeklyMileage === "under_20";

  switch (input.targetDistance) {
    case "1500m":
      return {
        fast: {
          title: `400m インターバル${envNote}（速め）`,
          detail: short
            ? "アップ後に 400m×5本（つなぎ200mジョグ）。動きを崩さずスピード刺激を入れます。"
            : isMs
              ? "ドリル後に 400m×5〜6本（RPより少し速め・つなぎ90〜120秒）。楽しみながらキレを出します。"
              : "400m×8〜10本（レースペースよりやや速め・つなぎ200mジョグ）。フォームが崩れる前に終了します。",
          durationHint: short ? "約30分" : isMs ? "約40分" : "約45分",
          intensity: "quality",
        },
        specific: {
          title: `400m・600m 変化走${envNote}（RP付近）`,
          detail: short
            ? "200m快調＋200mジョグを6〜8本。レースペースのリズムを体に覚えさせます。"
            : isPeakPhase
              ? "400m×6本または600m×4本をレースペースぴったりで（つなぎ長め）。余裕を残して整えます。"
              : "400m速め＋400m緩めの変化走を6〜8セット。呼吸の切り替えと粘りを作ります。",
          durationHint: short ? "約30分" : "約45分",
          intensity: "quality",
        },
        slowOrLong: {
          title: `1000m×3〜4本 or 持久ビルドアップ${envNote}（遅め）`,
          detail: short
            ? "20分ビルドアップジョグ（ラスト5分だけ少し上げる）。有酸素の土台を補います。"
            : isMs
              ? "1000m×2〜3本（RP+10〜15秒・つなぎ2〜3分）または30〜40分の継続ジョグで土台づくり。"
              : "1000m×3〜4本（RP+10〜15秒・つなぎ2〜3分）または40〜50分ビルドアップジョグで持久力を下支えします。",
          durationHint: short ? "約25分" : isMs ? "約40分" : "約50分",
          intensity: "steady",
        },
      };

    case "3000m":
      return {
        fast: {
          title: `400m×8〜12 / 45-15 インターバル${envNote}（速め）`,
          detail: short
            ? "45/15インターバル6〜8本（または400m×5本）。スピードの余裕幅を広げます。"
            : isMs
              ? "400m×6〜8本（RPより少し速め・つなぎ90秒）または200m×8本。軽快な接地を優先します。"
              : "400m×10〜12本（RPより速め・つなぎ200mジョグ）または45/15を10本。キレを養います。",
          durationHint: short ? "約30分" : isMs ? "約40分" : "約45分",
          intensity: "quality",
        },
        specific: {
          title: isPeakPhase
            ? `1000m インターバル${envNote}（RP仕上げ）`
            : `1000m / 1200m インターバル${envNote}（RP前後）`,
          detail: short
            ? "1000m×2本（RP前後・つなぎ長め）＋流し2本。動きが固まる前に締めます。"
            : isPeakPhase
              ? "1000m×3〜4本（RP前後・つなぎ200〜400mジョグ）。本番のリズムを確認します。"
              : "1000m×4〜5本（または1200m×3本）をRP前後で。追い込みすぎず8割強度で終えます。",
          durationHint: short ? "約30分" : "約45〜50分",
          intensity: "quality",
        },
        slowOrLong: {
          title: `2000m×2 or 変化走・ロングジョグ${envNote}（遅め）`,
          detail: short
            ? "20〜25分の変化走（1分速め＋1分緩め）。短時間でも持久刺激を入れます。"
            : isMs
              ? "1200m×2〜3本（RP+10秒）または40〜50分の余裕ジョグ。後半の粘りを作ります。"
              : "2000m×2本（RP+10〜15秒）または45〜60分のロングラン/ビルドアップで土台を支えます。",
          durationHint: short ? "約30分" : isMs ? "約45分" : "約55〜60分",
          intensity: "steady",
        },
      };

    case "5000m":
      return {
        fast: {
          title: `400m / 1000m インターバル${envNote}（速め）`,
          detail: short
            ? "400m×6本（RPより速め・つなぎ200mジョグ）。スピードの余裕を作ります。"
            : isMs
              ? "1000m×3本または400m×8本（余裕残し）。フォーム崩れの手前で終えます。"
              : "400m×10〜12本、または1000m×4〜5本（RP-5〜10秒・つなぎ200〜400m）。VO2max側を刺激します。",
          durationHint: short ? "約30分" : "約45〜50分",
          intensity: "quality",
        },
        specific: {
          title: isPeakPhase
            ? `1200m / 1600m クルーズ${envNote}（RP仕上げ）`
            : `1200m・1600m インターバル${envNote}（RP前後）`,
          detail: short
            ? "1200m×2本（RP前後・つなぎ90秒）。レースペースの感覚を研ぎます。"
            : "1200m×4本（または1600m×3本）をRP前後で実施。呼吸とリズムを一定に揃えます。",
          durationHint: short ? "約30分" : "約50分",
          intensity: "quality",
        },
        slowOrLong: {
          title: `ロングラン / 1000m変化走${envNote}（遅め）`,
          detail: short
            ? "25〜30分ビルドアップ（RP+20〜30秒から最後に1段上げる）。"
            : isLowVol
              ? "45〜55分のロングラン、または1000m速め/緩めの変化走×3セット。"
              : isHighVol
                ? "70〜90分のロングラン（RP+25〜40秒）、または変化走（1000m×5往復）。"
                : "55〜75分のロングラン、または変化走（1000m快調＋1000mジョグ×4）。",
          durationHint: short ? "約30分" : isHighVol ? "70〜90分" : "55〜70分",
          intensity: "steady",
        },
      };

    case "10km":
      return {
        fast: {
          title: `1000m / 400m インターバル${envNote}（速め）`,
          detail: short
            ? "400m×6本または1000m×2本（RPより少し速め）。キレとエコノミーを刺激します。"
            : "1000m×5〜6本（RP-5〜10秒・つなぎ200〜400mジョグ）、または400m×10〜12本で速い刺激を入れます。",
          durationHint: short ? "約30分" : "約50分",
          intensity: "quality",
        },
        specific: {
          title: isPeakPhase
            ? `1600m / 2000m クルーズ走${envNote}（RP仕上げ）`
            : `1600m / 2000m インターバル${envNote}（RP前後）`,
          detail: short
            ? "1600m×2本（RP前後・つなぎ90秒）。レースペースの楽さを確かめます。"
            : "1600m×3〜4本、または2000m×3本（RP前後・つなぎ2〜3分ジョグ）。大崩れしない巡航力を磨きます。",
          durationHint: short ? "約30分" : "約55分",
          intensity: "quality",
        },
        slowOrLong: {
          title: `ロングラン / 時間走・変化走${envNote}（遅め）`,
          detail: short
            ? "25〜30分の時間走（RP+20〜30秒からラスト5分ビルドアップ）。"
            : isLowVol
              ? "50〜65分のロングラン（会話できるペース〜RP+30秒）、または時間走30分。"
              : isHighVol
                ? "80〜100分のロングラン（RP+25〜40秒、後半少し上げてもOK）で持久の底上げ。"
                : "65〜85分のロングラン、または変化走・ビルドアップ40〜50分（RP+20〜30秒から上げる）。",
          durationHint: short ? "約30分" : isHighVol ? "80〜100分" : "60〜80分",
          intensity: "steady",
        },
      };

    case "half":
      return {
        fast: {
          title: `1000m / 1200m インターバル${envNote}（速め）`,
          detail: short
            ? "1000m×2〜3本（RP-10秒前後・つなぎ長め）。余裕を持ってキレを補います。"
            : "1000m×5〜6本（または1200m×4本）をRPより10〜15秒速めで実施。フォームの経済性を高めます。",
          durationHint: short ? "約30分" : "約50分",
          intensity: "quality",
        },
        specific: {
          title: `2000m クルーズ / 1600m 変化走${envNote}（RP前後）`,
          detail: short
            ? "2000m×1〜2本（RP前後）＋ジョグ。巡航リズムを体に刻みます。"
            : "2000m×3〜4本（または1600m×4本）をRP前後で。呼吸が乱れ切る手前をキープします。",
          durationHint: short ? "約30分" : "約55〜60分",
          intensity: "quality",
        },
        slowOrLong: {
          title: `ロングラン / ビルドアップ${envNote}（遅め）`,
          detail: short
            ? "30分のビルドアップ（RP+25秒から後半少し上げる）。"
            : isLowVol
              ? "70〜85分のロングラン（RP+25〜45秒）。まずは時間脚を作ります。"
              : isHighVol
                ? "95〜120分のロングラン（RP+20〜40秒・後半5kmだけ少し上げる）。"
                : "80〜105分のロングラン（RP+25〜40秒・補給の練習も兼ねて）。",
          durationHint: short
            ? "約30分"
            : isHighVol
              ? "95〜120分"
              : "80〜105分",
          intensity: "steady",
        },
      };

    case "full":
      return {
        fast: {
          title: `1200m / 1600m インターバル${envNote}（速め）`,
          detail: short
            ? "1200m×2本（RPより少し速め・つなぎ長め）。脚の回転を軽く保ちます。"
            : "1200m×4本または1600m×3本（RPより15〜25秒速め）。スピード余裕幅と走りの効率を上げます。",
          durationHint: short ? "約30分" : "約55分",
          intensity: "quality",
        },
        specific: {
          title: `2000m クルーズ / 変化走${envNote}（RP前後）`,
          detail: short
            ? "2000m×1〜2本をマラソンペース感で。接地と呼吸の安定を確認します。"
            : "2000m×4〜5本（RP前後・つなぎ400mジョグ）。または1000mRP/1000m緩めの変化走。",
          durationHint: short ? "約30分" : "約60〜65分",
          intensity: "quality",
        },
        slowOrLong: {
          title: `ロングラン（距離・時間脚づくり）${envNote}`,
          detail: short
            ? "30分ジョグ＋流し3本（週末の長い時間を作れる日へ回してもOK）。"
            : isLowVol
              ? "85〜105分のロングラン（会話できるペース・無理なく脚を作る）。"
              : isHighVol
                ? "120〜150分のロングラン（RP+20〜40秒・給水/補給テスト込み）。"
                : "100〜130分のロングラン（RP+25〜45秒・後半失速しない配分練習）。",
          durationHint: short
            ? "約30分"
            : isHighVol
              ? "120〜150分"
              : "100〜130分",
          intensity: "steady",
        },
      };
  }
}

function selectQualityPlanCards(
  input: RunningCoachRequest,
  raceTimeline: RaceTimeline,
  env: TrainingEnv,
  weeklyMileage: WeeklyMileage,
  targetCount: number,
  mix: QualityMix,
): readonly WorkoutCard[] {
  if (targetCount <= 0) {
    return [];
  }
  const bundle = getFunnelWorkouts(input, raceTimeline, env, weeklyMileage);
  const isBasePhase =
    raceTimeline === "one_to_three_months" || raceTimeline === "none";

  let ordered: readonly WorkoutCard[];
  switch (mix) {
    case "speed_focus":
      ordered = [bundle.fast, bundle.specific, bundle.slowOrLong];
      break;
    case "endurance_long":
      ordered = [bundle.slowOrLong, bundle.specific, bundle.fast];
      break;
    case "tempo_cruise":
      ordered = [bundle.specific, bundle.slowOrLong, bundle.fast];
      break;
    case "both_fast_slow":
      ordered = [bundle.fast, bundle.slowOrLong, bundle.specific];
      break;
    default:
      // Peaking Funnel: wide base (fast + slow/long) -> narrow near race (RP specific)
      ordered = isBasePhase
        ? [bundle.fast, bundle.slowOrLong, bundle.specific]
        : [bundle.specific, bundle.fast, bundle.slowOrLong];
      break;
  }

  return ordered.slice(0, targetCount);
}

function pickSpacedQualitySlots(
  activeIndices: ReadonlySet<number>,
  count: number,
  raceTimeline: RaceTimeline,
  schedule: PreferredSchedule = "weekend_long",
): readonly number[] {
  if (count <= 0) return [];
  if (raceTimeline === "race_week") {
    return activeIndices.has(3) ? [3] : [[...activeIndices][0] ?? 3];
  }
  const preferredOrder =
    schedule === "midweek_key"
      ? count === 1
        ? [2, 3, 5, 1, 4]
        : count === 2
          ? [2, 5, 6, 0, 3, 4]
          : [0, 2, 5, 6, 4, 3]
      : schedule === "weekday_even"
        ? count === 1
          ? [4, 2, 5, 1, 3]
          : count === 2
            ? [1, 4, 0, 6, 2, 5]
            : [0, 2, 4, 6, 1, 5]
        : count === 1
          ? [5, 4, 3, 2, 1]
          : count === 2
            ? [1, 5, 2, 6, 4, 3]
            : [1, 3, 5, 6, 2, 4];

  const selected: number[] = [];
  for (const idx of preferredOrder) {
    if (selected.length >= count) break;
    if (!activeIndices.has(idx)) continue;
    // Avoid back-to-back hard days whenever possible
    if (selected.some((s) => Math.abs(s - idx) <= 1)) continue;
    selected.push(idx);
  }
  if (selected.length < count) {
    for (const idx of preferredOrder) {
      if (selected.length >= count) break;
      if (activeIndices.has(idx) && !selected.includes(idx)) {
        selected.push(idx);
      }
    }
  }
  return selected.sort((a, b) => a - b);
}

export function buildRuleBasedRunningPlan(
  input: RunningCoachRequest,
): RunningCoachPlan {
  const raceTimeline: RaceTimeline = input.raceTimeline ?? "none";
  const discomfortArea: DiscomfortArea = input.discomfortArea ?? "none";
  const trainingEnv: TrainingEnv = input.trainingEnv ?? "road";
  const focusChallenge: FocusChallenge = input.focusChallenge ?? "consistency";
  const hasDiscomfort = discomfortArea !== "none";
  const isShort = trainingEnv === "short_time";
  const shouldDropQuality =
    input.fatigueLevel === "high" ||
    hasDiscomfort ||
    focusChallenge === "return_from_injury" ||
    focusChallenge === "heavy_legs";

  const preferredSchedule: PreferredSchedule =
    input.preferredSchedule ?? "weekend_long";
  const activeIndices = getTrainingDayIndices(
    input.weeklySessions,
    preferredSchedule,
  );
  const weeklyMileage = input.weeklyMileage ?? "unknown";
  const requestedQualityCount: QualitySessionsPerWeek =
    input.qualitySessionsPerWeek ??
    (input.weeklySessions >= 4 ? 2 : input.weeklySessions >= 2 ? 1 : 0);
  const requestedQualityMix: QualityMix =
    input.qualityMix ??
    (focusChallenge === "speed"
      ? "speed_focus"
      : focusChallenge === "late_fade"
        ? "endurance_long"
        : "funnel_auto");
  const effectiveQualityCount = shouldDropQuality
    ? 0
    : raceTimeline === "race_week"
      ? Math.min(1, requestedQualityCount)
      : Math.min(requestedQualityCount, input.weeklySessions);
  const qualitySlots = pickSpacedQualitySlots(
    activeIndices,
    effectiveQualityCount,
    raceTimeline,
    preferredSchedule,
  );
  const qualityCards =
    raceTimeline === "race_week" && effectiveQualityCount > 0
      ? [
          {
            title: "レース前の軽い刺激入れ（調整）",
            detail: isShort
              ? "15分ジョグ＋流し3本（またはレースペースで200m×2本）。疲労を抜くのが目的なので絶対に追い込みません。"
              : "20分ジョグ＋レースペースで400m×2本（または1000m×1本を気持ちよく）＋流し2本。余力をたっぷり残して整えます。",
            durationHint: isShort ? "約25分" : "約30分",
            intensity: "steady" as const,
          },
        ]
      : selectQualityPlanCards(
          input,
          raceTimeline,
          trainingEnv,
          weeklyMileage,
          qualitySlots.length,
          requestedQualityMix,
        );
  const slotToWorkout = new Map<number, WorkoutCard>();
  qualitySlots.forEach((slotIdx, i) => {
    const card = qualityCards[i];
    if (card) slotToWorkout.set(slotIdx, card);
  });
  const envSuffix = getEnvDetailSuffix(trainingEnv);
  const paceGuide = estimatePaceGuide(
    input.currentLevel,
    input.targetDistance,
    input.seasonBest,
  );
  const bestPaceForDist =
    input.seasonBest && input.seasonBest.trim().length > 0
      ? extractRacePaceSecondsPerKm(input.seasonBest, input.targetDistance)
      : null;
  const basePaceForDist =
    bestPaceForDist ??
    extractRacePaceSecondsPerKm(input.currentLevel, input.targetDistance);
  const withDist = (durationHint: string, intensity: WorkoutIntensity) =>
    formatDurationWithDistance(durationHint, basePaceForDist, intensity);
  const easyDurationHint = isShort
    ? "20〜30分"
    : input.fatigueLevel === "high" || raceTimeline === "race_week"
      ? "20〜30分"
      : weeklyMileage === "under_20"
        ? "20〜30分"
        : weeklyMileage === "60_to_90" || weeklyMileage === "over_90"
          ? "40〜55分"
          : input.runnerCategory === "middle_school"
            ? "30分前後"
            : "35〜45分";
  const discomfortInfo =
    discomfortArea !== "none" ? DISCOMFORT_GUIDANCE[discomfortArea] : null;

  const weeklyMenu: DailyWorkout[] = WEEKDAYS.map((day, index) => {
    if (raceTimeline === "race_week" && index === 6) {
      return {
        day,
        title: "レース・記録会（または軽ジョグ）",
        detail:
          "最初の2〜3kmは『遅すぎかな？』と感じるくらい抑えて入り、中盤から余裕で拾う体感ルールでまとめましょう。",
        intensity: "steady",
        durationHint: "本番目安",
      };
    }

    if (!activeIndices.has(index)) {
      return {
        day,
        title:
          raceTimeline === "race_week"
            ? "完全休養（整える日）"
            : "完全休養 or 軽いストレッチ",
        detail:
          raceTimeline === "race_week"
            ? "不安でも練習を足し算せず、睡眠と股関節まわりの軽いストレッチで疲労を抜きます。"
            : "走らずに足と神経を回復させる日。お風呂上がりの股関節ストレッチだけで十分です。",
        intensity: "rest",
        durationHint: "10分（任意）",
      };
    }

    const assignedWorkout = slotToWorkout.get(index);
    if (assignedWorkout) {
      return {
        day,
        title: assignedWorkout.title,
        detail: assignedWorkout.detail,
        intensity: assignedWorkout.intensity,
        durationHint: withDist(
          assignedWorkout.durationHint,
          assignedWorkout.intensity,
        ),
      };
    }

    if (discomfortInfo !== null) {
      return {
        day,
        title: "様子見の回復ジョグ / 代替運動",
        detail: `痛みが出たら無理せず中止。${discomfortInfo.alt}`,
        intensity: "easy",
        durationHint: withDist(isShort ? "15〜20分" : "20〜25分", "easy"),
      };
    }

    if (focusChallenge === "return_from_injury") {
      return {
        day,
        title: "歩き交じりの復帰ジョグ",
        detail:
          "ジョグ3分＋歩き1分を繰り返すなど、翌朝に張りが出ない範囲だけで少しずつ感覚を戻します。",
        intensity: "easy",
        durationHint: withDist("20〜25分", "easy"),
      };
    }

    return {
      day,
      title:
        input.fatigueLevel === "high" ||
        focusChallenge === "heavy_legs" ||
        raceTimeline === "race_week"
          ? "回復ジョグ（会話できるペース）"
          : "基礎ジョグ + 流し2〜3本",
      detail:
        input.fatigueLevel === "high" ||
        focusChallenge === "heavy_legs" ||
        raceTimeline === "race_week"
          ? `時計は見すぎず、呼吸がラクなペースで短めに。走り終えたときに『もう少し走れそう』がベストです。${envSuffix}`
          : `会話できるペースでリズムよく走り、最後に気持ちよく80mの流しを入れて動きを整えます。${envSuffix}`,
      intensity: "easy",
      durationHint: withDist(easyDurationHint, "easy"),
    };
  });

  const weeklyTheme = discomfortInfo
    ? `${discomfortInfo.label}を守りながら、悪化させず回復を優先する1週間`
    : raceTimeline === "race_week"
      ? "練習を足し算せず、抜いた余裕を信じて整えるレース週"
      : raceTimeline === "two_to_four_weeks"
        ? `${input.targetDistance}仕上げ期: レース感覚を整えつつ余力を残す1週間`
        : focusChallenge === "return_from_injury"
          ? "焦らず『明日も走れる範囲』で土台を戻す復帰の1週間"
          : input.fatigueLevel === "high"
            ? "まずは疲労を抜いて、走る楽しさを取り戻す回復の1週間"
            : input.runnerCategory === "middle_school"
              ? "追い込みすぎず、動きの軽さと『また走りたい』を積む1週間"
              : `${input.targetDistance}に向けて、余力を残しながら継続リズムを作る1週間`;

  const noteLine =
    input.note.length > 0
      ? `「${input.note}」という点も踏まえて、`
      : "今の走力・時期・環境をベースに、";

  const coachAdvice = discomfortInfo
    ? `${noteLine}今週は${discomfortInfo.label}の回復を最優先にしてポイント練習を外しました。『まだ走れるか』ではなく『悪化させず明日も走れるか』で止めるのが結果的に近道です。`
    : raceTimeline === "race_week"
      ? `${noteLine}レース直前は不安でも練習を足し算しなくて大丈夫です。抜いた分の余裕を信じてスタートラインに立ち、最初の2〜3kmは抑えて入りましょう。`
      : input.fatigueLevel === "high"
        ? `${noteLine}今週はあえてポイント練習を外しました。疲れているときに無理にこなすより、一度しっかり抜いた方が来週以降の伸びが大きくなります。`
        : `${noteLine}ピーキングファネルの考え方で、時期と距離（${input.targetDistance}）に合わせて速め・遅めの刺激をバランスよく配置しました。やってみてズレたら、また一緒に調整しましょう。`;

  const caution = discomfortInfo
    ? discomfortInfo.caution
    : input.runnerCategory === "middle_school"
      ? "成長期は痛みが出やすいので、すね・膝・かかとに違和感がある日は迷わずジョグを短縮または休養に切り替えてください。"
      : "睡眠不足や張りがある日は、設定ペースにこだわらずジョグに落としてOKです。練習の消化率より『ケガなく来週につなぐこと』を最優先にしてください。";

  const firstQualityDay =
    qualitySlots.length > 0 ? WEEKDAYS[qualitySlots[0] ?? 1] : null;
  const secondQualityDay =
    qualitySlots.length > 1 ? WEEKDAYS[qualitySlots[1] ?? 5] : null;
  const priorityRule = discomfortInfo
    ? `【優先順位】1. 完全休養・睡眠 ＞ 2. ${discomfortInfo.alt} ＞ 3. 痛みがゼロの短時間ジョグ。予定が飛んでも翌日に詰め込まず、そのまま次の回復日へ進みます。`
    : raceTimeline === "race_week"
      ? "【優先順位】1. 睡眠と体調回復 ＞ 2. 木曜前後の軽い刺激入れ ＞ 3. 短めのジョグ。不安で練習を足さず、休む勇気を優先します。"
      : firstQualityDay && secondQualityDay
        ? `【優先順位】今週1回休んだら『${secondQualityDay}（持続/ロング側）と${firstQualityDay}（速め刺激）を優先して残し、つなぎのジョグから削る』でOK。翌日に詰め込んで取り返しません。`
        : firstQualityDay
          ? `【優先順位】今週1回休んだら『${firstQualityDay}のメイン練習を残し、つなぎのジョグを1回削る』でOK。脚が重ければメインも時間走やジョグへ落として大丈夫です。`
          : "【優先順位】今週は回復と継続が最優先。1回飛んでも責めず、できる日に短めのジョグか散歩10分だけつなぎます。";

  return {
    weeklyTheme,
    paceGuide,
    priorityRule,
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
    ...(plan.paceGuide ? [plan.paceGuide] : []),
    ...(plan.priorityRule ? [plan.priorityRule] : []),
    ...(input !== null
      ? [
          `条件: ${input.targetDistance} / 週${input.weeklySessions}回 / 走力: ${input.currentLevel}${
            input.seasonBest ? ` / シーズンベスト: ${input.seasonBest}` : ""
          }${
            input.weeklyMileage && input.weeklyMileage !== "unknown"
              ? ` / 週間距離: ${WEEKLY_MILEAGE_LABELS[input.weeklyMileage]}`
              : ""
          }`,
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
