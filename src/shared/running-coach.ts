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

export type WorkoutIntensity = "rest" | "easy" | "steady" | "quality";

export interface RunningCoachRequest {
  readonly runnerCategory: RunnerCategory;
  readonly targetDistance: TargetDistance;
  readonly currentLevel: string;
  readonly seasonBest?: string;
  readonly weeklyMileage?: WeeklyMileage;
  readonly weeklySessions: number;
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
  const steadyLow = basePace + 20;
  const steadyHigh = basePace + 35;
  const tempoLow = basePace + 5;
  const tempoHigh = basePace + 18;
  const shortIntervalLow = Math.max(150, basePace - 12);
  const shortIntervalHigh = Math.max(160, basePace - 2);
  return `目安ペース（${sourceLabel}）: ジョグ ${formatPace(jogLow)}〜${formatPace(jogHigh)}/km ｜ 時間走・ビルドアップ ${formatPace(steadyLow)}〜${formatPace(steadyHigh)}/km ｜ テンポ ${formatPace(tempoLow)}〜${formatPace(tempoHigh)}/km ｜ 45/15疾走 ${formatPace(shortIntervalLow)}〜${formatPace(shortIntervalHigh)}/km`;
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

function getQualityWorkout(
  input: RunningCoachRequest,
  raceTimeline: RaceTimeline,
  env: TrainingEnv,
  focus: FocusChallenge,
): {
  readonly title: string;
  readonly detail: string;
  readonly durationHint: string;
} {
  const short = env === "short_time";
  const envNote =
    env === "track"
      ? "（トラックでリズム確認）"
      : env === "park_turf"
        ? "（芝・柔らかい路面で実施）"
        : "";

  if (raceTimeline === "race_week") {
    return {
      title: "レース前の軽い刺激入れ（調整）",
      detail: short
        ? "15分ジョグ＋流し3本（またはレースペースで200m×2本）。疲労を抜くのが目的なので絶対に追い込みません。"
        : "20分ジョグ＋レースペースで400m×2本（または1000m×1本を気持ちよく）＋流し2本。余力をたっぷり残して整えます。",
      durationHint: short ? "約25分" : "約30分",
    };
  }

  if (focus === "late_fade") {
    return {
      title:
        raceTimeline === "two_to_four_weeks"
          ? `仕上げのネガティブビルドアップ${envNote}`
          : `後半に上げるビルドアップ時間走${envNote}`,
      detail: short
        ? "レースペース+20〜30秒から15分間だけ走り、最後の5分を自然に1段上げます。前半突っ込まない感覚を刻みます。"
        : "アップ後、レースペース+20〜30秒から入って後半に少し上げる20〜30分の時間走。崩れずに終える感覚を育てます。",
      durationHint: short
        ? "約30分"
        : input.runnerCategory === "middle_school"
          ? "約40分"
          : "約45〜50分",
    };
  }

  if (input.runnerCategory === "middle_school") {
    return {
      title: `動きづくり + 余裕を持った変化走${envNote}`,
      detail: short
        ? "ドリルと流し2本のあと、200m快調走＋200mジョグを4〜5本。フォームの軽さと楽しさを保ちます。"
        : "ドリルと流し3本のあと、200m快調走＋200mジョグを6〜8本。苦しくなる一歩手前で止めて、フォームの軽さを保ちます。",
      durationHint: short ? "約25〜30分" : "約40分",
    };
  }

  if (input.runnerCategory === "high_school") {
    if (input.targetDistance === "1500m" || input.targetDistance === "3000m") {
      return {
        title: `45/15 インターバル＋動きづくり${envNote}`,
        detail: short
          ? "45秒快調走＋15秒ジョグを6〜8本。出し切らず、接地リズムと腕振りの軽さを維持します。"
          : "ドリル後に45秒快調走＋15秒ジョグを8〜10本。翌日の学校生活や補強にも余裕が残る8割強度で締めます。",
        durationHint: short ? "約30分" : "約45分",
      };
    }
    return {
      title: `クルーズ変化走（余裕残し）${envNote}`,
      detail: short
        ? "1000mをレースペース＋10秒前後で2本（つなぎ長め）。動きが固まる前に終えます。"
        : "アップ後に1000m×3〜4本（または15分テンポ走）。追い込みすぎず、フォームの再現性と継続を両立します。",
      durationHint: short ? "約30分" : "約50分",
    };
  }

  // citizen
  if (
    focus === "speed" ||
    input.targetDistance === "1500m" ||
    input.targetDistance === "3000m"
  ) {
    return {
      title: `45/15 インターバル（余裕残し）${envNote}`,
      detail: short
        ? "10分アップ＋45秒快調走/15秒ジョグを6本＋ダウン。呼吸が乱れ切る前に終えます。"
        : "45秒快調走＋15秒ジョグを8〜10本。呼吸が乱れ切る前に終え、リズムと接地感覚を揃えます。",
      durationHint: short ? "約25〜30分" : "約45分",
    };
  }

  if (input.targetDistance === "half" || input.targetDistance === "full") {
    return {
      title: `快適ペースのクルーズ走${envNote}`,
      detail: short
        ? "レースペース+20秒程度で15分だけ一定リズム。仕事終わりの時短でも質を保てます。"
        : "レースペース+20〜30秒から入り、会話ギリギリの手前で20〜30分。ラストに余力を残して終えます。",
      durationHint: short ? "約30分" : "約50分",
    };
  }

  return {
    title: `リズム重視のテンポ走 / 変化走${envNote}`,
    detail: short
      ? "アップジョグ後に、目標ペースより少し余裕ある強度で10分だけ。出し切らず8割で終了します。"
      : "アップジョグ後に、目標ペースより少し余裕のあるペースで10〜15分（または1000m×3本・つなぎ長め）。出し切らず8割で終了します。",
    durationHint: short ? "約25〜30分" : "約45分",
  };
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

  const activeIndices = getTrainingDayIndices(input.weeklySessions);
  const qualitySlot = shouldDropQuality
    ? -1
    : raceTimeline === "race_week"
      ? 3
      : 5;
  const steadySlot =
    !shouldDropQuality &&
    raceTimeline !== "race_week" &&
    input.fatigueLevel === "low" &&
    input.weeklySessions >= 4
      ? 2
      : -1;
  const qualityWorkout = getQualityWorkout(
    input,
    raceTimeline,
    trainingEnv,
    focusChallenge,
  );
  const envSuffix = getEnvDetailSuffix(trainingEnv);
  const paceGuide = estimatePaceGuide(
    input.currentLevel,
    input.targetDistance,
    input.seasonBest,
  );
  const weeklyMileage = input.weeklyMileage ?? "unknown";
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

    if (index === qualitySlot) {
      return {
        day,
        title: qualityWorkout.title,
        detail: qualityWorkout.detail,
        intensity: raceTimeline === "race_week" ? "steady" : "quality",
        durationHint: qualityWorkout.durationHint,
      };
    }

    if (index === steadySlot) {
      return {
        day,
        title: isShort
          ? "時短ビルドアップ（15〜20分）"
          : "気持ちよく上げるビルドアップジョグ",
        detail: isShort
          ? "前半10分をゆっくり入り、ラスト5〜8分だけ自然に1段上げます。フォームが崩れたらすぐ落とします。"
          : `前半はゆっくり入り、ラスト10分だけ自然にペースが上がる感覚で。${envSuffix}`,
        intensity: "steady",
        durationHint: isShort
          ? "20〜25分"
          : input.runnerCategory === "middle_school"
            ? "約35分"
            : "約45分",
      };
    }

    if (discomfortInfo !== null) {
      return {
        day,
        title: "様子見の回復ジョグ / 代替運動",
        detail: `痛みが出たら無理せず中止。${discomfortInfo.alt}`,
        intensity: "easy",
        durationHint: isShort ? "15〜20分" : "20〜25分",
      };
    }

    if (focusChallenge === "return_from_injury") {
      return {
        day,
        title: "歩き交じりの復帰ジョグ",
        detail:
          "ジョグ3分＋歩き1分を繰り返すなど、翌朝に張りが出ない範囲だけで少しずつ感覚を戻します。",
        intensity: "easy",
        durationHint: "20〜25分",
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
      durationHint: easyDurationHint,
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
        : `${noteLine}メイン練習は週1回に絞り、つなぎは会話できるジョグで回復を優先しています。やってみてズレたら、また一緒に調整しましょう。`;

  const caution = discomfortInfo
    ? discomfortInfo.caution
    : input.runnerCategory === "middle_school"
      ? "成長期は痛みが出やすいので、すね・膝・かかとに違和感がある日は迷わずジョグを短縮または休養に切り替えてください。"
      : "睡眠不足や張りがある日は、設定ペースにこだわらずジョグに落としてOKです。練習の消化率より『ケガなく来週につなぐこと』を最優先にしてください。";

  return {
    weeklyTheme,
    paceGuide,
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
