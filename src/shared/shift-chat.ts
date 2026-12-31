import {
  type AutomationCategoryId,
  findAutomationCategoryById,
} from "./automation-categories.ts";
import {
  AUTOMATION_BUDGET_LABELS,
  AUTOMATION_COMFORT_LABELS,
  AUTOMATION_DOMAIN_LABELS,
  AUTOMATION_FREQUENCY_LABELS,
  AUTOMATION_RISK_LABELS,
  AUTOMATION_SCALE_LABELS,
  AUTOMATION_TOOL_LABELS,
  type AutomationDomain,
  type AutomationEngineerRequest,
  type AutomationEngineerResponse,
  type BudgetPolicy,
  type CurrentTool,
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
  type DataRiskLevel,
  MAX_AUTOMATION_NOTE_LENGTH,
  MAX_PAIN_POINT_LENGTH,
  type TaskFrequency,
  type TeamScale,
  type TechComfort,
  buildAutomationPainPresets,
  buildSimplerAutomationRequest,
  formatAutomationBlueprintAsText,
} from "./automation-engineer.ts";
import {
  type CounselingGoal,
  type CounselingTone,
  DEFAULT_LIFE_COUNSELOR_REQUEST,
  type EmotionalLoad,
  LIFE_ENERGY_LABELS,
  LIFE_GOAL_LABELS,
  LIFE_LOAD_LABELS,
  LIFE_TONE_LABELS,
  LIFE_TOPIC_LABELS,
  type LifeCounselorRequest,
  type LifeCounselorResponse,
  type LifeEnergyFoundation,
  type LifeTopic,
  MAX_LIFE_NOTE_LENGTH,
  MAX_LIFE_WORRY_LENGTH,
  buildLifeWorryPresets,
  buildSimplerLifeRequest,
  formatLifeCounselorNoteAsText,
  getLifeToneChoices,
  isHighDistressContext,
} from "./life-counselor.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  DISCOMFORT_AREA_LABELS,
  type DiscomfortArea,
  FOCUS_CHALLENGE_LABELS,
  type FatigueLevel,
  type FocusChallenge,
  MAX_CURRENT_LEVEL_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_SEASON_BEST_LENGTH,
  MIN_WEEKLY_SESSIONS,
  PREFERRED_SCHEDULE_LABELS,
  type PreferredSchedule,
  QUALITY_MIX_LABELS,
  QUALITY_SESSIONS_LABELS,
  type QualityMix,
  type QualitySessionsPerWeek,
  RACE_TIMELINE_LABELS,
  type RaceTimeline,
  type RunnerCategory,
  type RunningCoachRequest,
  type RunningCoachResponse,
  TRAINING_ENV_LABELS,
  type TargetDistance,
  type TrainingEnv,
  WEEKLY_MILEAGE_LABELS,
  type WeeklyMileage,
  formatPlanAsText,
} from "./running-coach.ts";
import type { ShiftRole, ShiftRoleId } from "./shifts.ts";
import type { FeedbackReason } from "./telemetry.ts";
import {
  DEFAULT_WHYLY_TUTOR_REQUEST,
  type ExplanationStyle,
  MAX_TUTOR_NOTE_LENGTH,
  MAX_TUTOR_TOPIC_LENGTH,
  type StuckPattern,
  type StudentGrade,
  TUTOR_GRADE_LABELS,
  TUTOR_LEVEL_LABELS,
  TUTOR_STUCK_LABELS,
  TUTOR_STYLE_LABELS,
  TUTOR_SUBJECT_LABELS,
  TUTOR_URGENCY_LABELS,
  type TutorCurrentLevel,
  type TutorSubject,
  type TutorUrgency,
  type WhylyTutorRequest,
  type WhylyTutorResponse,
  buildSimplerTutorRequest,
  buildTutorTopicPresets,
  formatTutorPlanAsText,
} from "./whyly-tutor.ts";

export type ChatStep =
  | "select_role"
  | "coming_soon"
  | "ask_category"
  | "ask_distance"
  | "ask_level"
  | "ask_season_best"
  | "ask_weekly_mileage"
  | "ask_race_timeline"
  | "ask_sessions"
  | "ask_schedule"
  | "ask_quality_sessions"
  | "ask_quality_mix"
  | "ask_fatigue"
  | "ask_discomfort"
  | "ask_training_env"
  | "ask_focus_challenge"
  | "ask_note"
  | "ask_tutor_grade"
  | "ask_tutor_subject"
  | "ask_tutor_topic"
  | "ask_tutor_stuck"
  | "ask_tutor_style"
  | "ask_tutor_urgency"
  | "ask_tutor_level"
  | "ask_tutor_note"
  | "ask_auto_domain"
  | "ask_auto_scale"
  | "ask_auto_tool"
  | "ask_auto_pain"
  | "ask_auto_comfort"
  | "ask_auto_budget"
  | "ask_auto_frequency"
  | "ask_auto_risk"
  | "ask_auto_note"
  | "ask_life_topic"
  | "ask_life_load"
  | "ask_life_energy"
  | "ask_life_worry"
  | "ask_life_goal"
  | "ask_life_tone"
  | "ask_life_note"
  | "generating"
  | "delivered"
  | "error";

export type CopyStatus = "idle" | "copied" | "failed";

export type IntakeDepth = "quick" | "detailed";

export interface IntakeQuestionCounts {
  readonly quick: number;
  readonly detailed: number;
}

export interface SelectChoice<T> {
  readonly value: T;
  readonly label: string;
}

export interface IntakeProgress {
  readonly current: number;
  readonly total: number;
}

export interface IntakeSummaryChip {
  readonly step: ChatStep;
  readonly label: string;
}

export interface CustomInputConfig {
  readonly label: string;
  readonly placeholder: string;
  readonly maxLength: number;
  readonly multiline: boolean;
  readonly emptyError: string;
  readonly maxLengthError: string;
}

export type ChatDeliverable =
  | {
      readonly roleId: "running-coach";
      readonly request: RunningCoachRequest;
      readonly response: RunningCoachResponse;
      readonly restoredFromHistory?: true;
      readonly isSample?: true;
    }
  | {
      readonly roleId: "whyly-tutor";
      readonly request: WhylyTutorRequest;
      readonly response: WhylyTutorResponse;
      readonly isSample?: true;
    }
  | {
      readonly roleId: "automation-engineer";
      readonly request: AutomationEngineerRequest;
      readonly response: AutomationEngineerResponse;
      readonly restoredFromHistory?: true;
      readonly isSample?: true;
    }
  | {
      readonly roleId: "life-counselor";
      readonly request: LifeCounselorRequest;
      readonly response: LifeCounselorResponse;
      readonly isSample?: true;
    };

export interface DeliverableChatMessage {
  readonly id: string;
  readonly sender: "coach";
  readonly kind: "deliverable";
  readonly deliverable: ChatDeliverable;
}

export type ChatMessage =
  | {
      readonly id: string;
      readonly sender: "coach";
      readonly kind: "text";
      readonly text: string;
    }
  | {
      readonly id: string;
      readonly sender: "coach";
      readonly kind: "coming_soon";
      readonly role: ShiftRole;
    }
  | DeliverableChatMessage
  | {
      readonly id: string;
      readonly sender: "coach";
      readonly kind: "error";
      readonly messages: readonly string[];
    }
  | {
      readonly id: string;
      readonly sender: "user";
      readonly kind: "text";
      readonly text: string;
    };

export type ShiftGenerateEffect =
  | { readonly kind: "running-coach"; readonly request: RunningCoachRequest }
  | { readonly kind: "whyly-tutor"; readonly request: WhylyTutorRequest }
  | {
      readonly kind: "automation-engineer";
      readonly request: AutomationEngineerRequest;
    }
  | {
      readonly kind: "life-counselor";
      readonly request: LifeCounselorRequest;
    };

export type QuickReplyOption =
  | {
      readonly kind: "select_role";
      readonly label: string;
      readonly roleId: ShiftRoleId;
      readonly badge?: string;
      readonly tone?: "primary" | "secondary";
    }
  | {
      readonly kind: "set_category";
      readonly label: string;
      readonly value: RunnerCategory;
    }
  | {
      readonly kind: "set_distance";
      readonly label: string;
      readonly value: TargetDistance;
    }
  | {
      readonly kind: "set_level";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "set_season_best";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "set_weekly_mileage";
      readonly label: string;
      readonly value: WeeklyMileage;
    }
  | {
      readonly kind: "set_race_timeline";
      readonly label: string;
      readonly value: RaceTimeline;
    }
  | {
      readonly kind: "set_sessions";
      readonly label: string;
      readonly value: number;
    }
  | {
      readonly kind: "set_schedule";
      readonly label: string;
      readonly value: PreferredSchedule;
    }
  | {
      readonly kind: "set_quality_sessions";
      readonly label: string;
      readonly value: QualitySessionsPerWeek;
    }
  | {
      readonly kind: "set_quality_mix";
      readonly label: string;
      readonly value: QualityMix;
    }
  | {
      readonly kind: "set_fatigue";
      readonly label: string;
      readonly value: FatigueLevel;
    }
  | {
      readonly kind: "set_discomfort";
      readonly label: string;
      readonly value: DiscomfortArea;
    }
  | {
      readonly kind: "set_training_env";
      readonly label: string;
      readonly value: TrainingEnv;
    }
  | {
      readonly kind: "set_focus_challenge";
      readonly label: string;
      readonly value: FocusChallenge;
    }
  | {
      readonly kind: "set_note";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "set_tutor_grade";
      readonly label: string;
      readonly value: StudentGrade;
    }
  | {
      readonly kind: "set_tutor_subject";
      readonly label: string;
      readonly value: TutorSubject;
    }
  | {
      readonly kind: "set_tutor_topic";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "set_tutor_stuck";
      readonly label: string;
      readonly value: StuckPattern;
    }
  | {
      readonly kind: "set_tutor_style";
      readonly label: string;
      readonly value: ExplanationStyle;
    }
  | {
      readonly kind: "set_tutor_urgency";
      readonly label: string;
      readonly value: TutorUrgency;
    }
  | {
      readonly kind: "set_tutor_level";
      readonly label: string;
      readonly value: TutorCurrentLevel;
    }
  | {
      readonly kind: "set_tutor_note";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "set_auto_domain";
      readonly label: string;
      readonly value: AutomationDomain;
    }
  | {
      readonly kind: "set_auto_scale";
      readonly label: string;
      readonly value: TeamScale;
    }
  | {
      readonly kind: "set_auto_tool";
      readonly label: string;
      readonly value: CurrentTool;
    }
  | {
      readonly kind: "set_auto_pain";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "set_auto_comfort";
      readonly label: string;
      readonly value: TechComfort;
    }
  | {
      readonly kind: "set_auto_budget";
      readonly label: string;
      readonly value: BudgetPolicy;
    }
  | {
      readonly kind: "set_auto_frequency";
      readonly label: string;
      readonly value: TaskFrequency;
    }
  | {
      readonly kind: "set_auto_risk";
      readonly label: string;
      readonly value: DataRiskLevel;
    }
  | {
      readonly kind: "set_auto_note";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "set_life_topic";
      readonly label: string;
      readonly value: LifeTopic;
    }
  | {
      readonly kind: "set_life_load";
      readonly label: string;
      readonly value: EmotionalLoad;
    }
  | {
      readonly kind: "set_life_energy";
      readonly label: string;
      readonly value: LifeEnergyFoundation;
    }
  | {
      readonly kind: "set_life_worry";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "set_life_goal";
      readonly label: string;
      readonly value: CounselingGoal;
    }
  | {
      readonly kind: "set_life_tone";
      readonly label: string;
      readonly value: CounselingTone;
    }
  | {
      readonly kind: "set_life_note";
      readonly label: string;
      readonly value: string;
    }
  | { readonly kind: "open_custom_input"; readonly label: string }
  | { readonly kind: "retry"; readonly label: string }
  | { readonly kind: "copy_deliverable"; readonly label: string }
  | { readonly kind: "adjust_deliverable"; readonly label: string }
  | {
      readonly kind: "followup_deliverable";
      readonly followupId: string;
      readonly label: string;
    }
  | {
      readonly kind: "preview_sample";
      readonly roleId: ShiftRoleId;
      readonly label: string;
    }
  | { readonly kind: "restart_role"; readonly label: string }
  | { readonly kind: "back_to_roles"; readonly label: string };

export interface ChatState {
  readonly step: ChatStep;
  readonly selectedRoleId: ShiftRoleId | null;
  readonly selectedCategoryId?: AutomationCategoryId | null;
  readonly intakeDepth: IntakeDepth;
  readonly runningDraft: RunningCoachRequest;
  readonly tutorDraft: WhylyTutorRequest;
  readonly automationDraft: AutomationEngineerRequest;
  readonly lifeDraft: LifeCounselorRequest;
  readonly messages: readonly ChatMessage[];
  readonly pendingEffect: ShiftGenerateEffect | null;
  readonly pendingIntroText: string | null;
  readonly lastError: readonly string[];
  readonly isCustomInputOpen: boolean;
  readonly nextMessageSeq: number;
}

export type ChatEffect =
  | { readonly kind: "none" }
  | { readonly kind: "generate"; readonly payload: ShiftGenerateEffect }
  | { readonly kind: "preview_sample"; readonly roleId: ShiftRoleId }
  | { readonly kind: "copy_deliverable" };

export interface QuickReplyTransition {
  readonly state: ChatState;
  readonly effect: ChatEffect;
}

export type CustomInputValidation =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly error: string };

export type CustomInputSubmission =
  | { readonly ok: true; readonly transition: QuickReplyTransition }
  | { readonly ok: false; readonly error: string };

export interface AdjustmentPlan {
  readonly nextEffect: ShiftGenerateEffect;
  readonly userLabel: string;
  readonly coachIntro: string;
}

const RUNNING_CATEGORY_CHOICES: readonly SelectChoice<RunnerCategory>[] = [
  { value: "middle_school", label: "中学生" },
  { value: "high_school", label: "高校生" },
  { value: "citizen", label: "市民ランナー" },
];

const RUNNING_DISTANCE_CHOICES: readonly SelectChoice<TargetDistance>[] = [
  { value: "1500m", label: "1500m" },
  { value: "3000m", label: "3000m" },
  { value: "5000m", label: "5000m" },
  { value: "10km", label: "10km" },
  { value: "half", label: "ハーフ" },
  { value: "full", label: "フル" },
];

const RUNNING_SESSION_CHOICES: readonly SelectChoice<number>[] = [
  { value: 2, label: "週2回" },
  { value: 3, label: "週3回" },
  { value: 4, label: "週4回" },
  { value: 5, label: "週5回" },
  { value: 6, label: "週6回" },
];

const RUNNING_SCHEDULE_CHOICES: readonly SelectChoice<PreferredSchedule>[] = [
  { value: "weekend_long", label: PREFERRED_SCHEDULE_LABELS.weekend_long },
  { value: "weekday_even", label: PREFERRED_SCHEDULE_LABELS.weekday_even },
  { value: "midweek_key", label: PREFERRED_SCHEDULE_LABELS.midweek_key },
];

const RUNNING_QUALITY_SESSION_CHOICES: readonly SelectChoice<QualitySessionsPerWeek>[] =
  [
    { value: 0, label: QUALITY_SESSIONS_LABELS[0] },
    { value: 1, label: QUALITY_SESSIONS_LABELS[1] },
    { value: 2, label: QUALITY_SESSIONS_LABELS[2] },
    { value: 3, label: QUALITY_SESSIONS_LABELS[3] },
  ];

const RUNNING_QUALITY_MIX_CHOICES: readonly SelectChoice<QualityMix>[] = [
  { value: "funnel_auto", label: QUALITY_MIX_LABELS.funnel_auto },
  { value: "both_fast_slow", label: QUALITY_MIX_LABELS.both_fast_slow },
  { value: "speed_focus", label: QUALITY_MIX_LABELS.speed_focus },
  { value: "endurance_long", label: QUALITY_MIX_LABELS.endurance_long },
  { value: "tempo_cruise", label: QUALITY_MIX_LABELS.tempo_cruise },
];

const RUNNING_FATIGUE_CHOICES: readonly SelectChoice<FatigueLevel>[] = [
  { value: "low", label: "余裕あり" },
  { value: "moderate", label: "ふつう" },
  { value: "high", label: "疲れ気味" },
];

const RUNNING_WEEKLY_MILEAGE_CHOICES: readonly SelectChoice<WeeklyMileage>[] = [
  { value: "under_20", label: WEEKLY_MILEAGE_LABELS.under_20 },
  { value: "20_to_40", label: WEEKLY_MILEAGE_LABELS["20_to_40"] },
  { value: "40_to_60", label: WEEKLY_MILEAGE_LABELS["40_to_60"] },
  { value: "60_to_90", label: WEEKLY_MILEAGE_LABELS["60_to_90"] },
  { value: "over_90", label: WEEKLY_MILEAGE_LABELS.over_90 },
  { value: "unknown", label: WEEKLY_MILEAGE_LABELS.unknown },
];

const SEASON_BEST_SKIP_CHOICE: SelectChoice<string> = {
  value: "",
  label: "まだない・分からない",
};

const RUNNING_RACE_TIMELINE_CHOICES: readonly SelectChoice<RaceTimeline>[] = [
  { value: "race_week", label: RACE_TIMELINE_LABELS.race_week },
  {
    value: "two_to_four_weeks",
    label: RACE_TIMELINE_LABELS.two_to_four_weeks,
  },
  {
    value: "one_to_three_months",
    label: RACE_TIMELINE_LABELS.one_to_three_months,
  },
  { value: "none", label: RACE_TIMELINE_LABELS.none },
];

const RUNNING_DISCOMFORT_CHOICES: readonly SelectChoice<DiscomfortArea>[] = [
  { value: "none", label: DISCOMFORT_AREA_LABELS.none },
  { value: "calf_achilles", label: DISCOMFORT_AREA_LABELS.calf_achilles },
  { value: "shin", label: DISCOMFORT_AREA_LABELS.shin },
  { value: "knee_thigh", label: DISCOMFORT_AREA_LABELS.knee_thigh },
  { value: "foot_sole", label: DISCOMFORT_AREA_LABELS.foot_sole },
  { value: "sleep_systemic", label: DISCOMFORT_AREA_LABELS.sleep_systemic },
];

const RUNNING_TRAINING_ENV_CHOICES: readonly SelectChoice<TrainingEnv>[] = [
  { value: "road", label: TRAINING_ENV_LABELS.road },
  { value: "track", label: TRAINING_ENV_LABELS.track },
  { value: "park_turf", label: TRAINING_ENV_LABELS.park_turf },
  { value: "short_time", label: TRAINING_ENV_LABELS.short_time },
];

const RUNNING_FOCUS_CHALLENGE_CHOICES: readonly SelectChoice<FocusChallenge>[] =
  [
    { value: "late_fade", label: FOCUS_CHALLENGE_LABELS.late_fade },
    { value: "speed", label: FOCUS_CHALLENGE_LABELS.speed },
    { value: "heavy_legs", label: FOCUS_CHALLENGE_LABELS.heavy_legs },
    { value: "consistency", label: FOCUS_CHALLENGE_LABELS.consistency },
    {
      value: "return_from_injury",
      label: FOCUS_CHALLENGE_LABELS.return_from_injury,
    },
  ];

const RUNNING_NOTE_CHOICES: readonly SelectChoice<string>[] = [
  { value: "", label: "特になし（おまかせ）" },
  {
    value: "2週間以内に記録会・レースがある",
    label: "2週間以内に記録会・レースがある",
  },
  { value: "最近、脚に少し張りがある", label: "最近、脚に少し張りがある" },
  { value: "まずは楽しく継続したい", label: "まずは楽しく継続したい" },
];

const TUTOR_SUBJECT_CHOICES: readonly SelectChoice<TutorSubject>[] = [
  { value: "math", label: TUTOR_SUBJECT_LABELS.math },
  { value: "english", label: TUTOR_SUBJECT_LABELS.english },
  { value: "science", label: TUTOR_SUBJECT_LABELS.science },
  { value: "social", label: TUTOR_SUBJECT_LABELS.social },
  { value: "japanese", label: TUTOR_SUBJECT_LABELS.japanese },
];

const TUTOR_STUCK_CHOICES: readonly SelectChoice<StuckPattern>[] = [
  { value: "formula_meaning", label: TUTOR_STUCK_LABELS.formula_meaning },
  { value: "problem_approach", label: TUTOR_STUCK_LABELS.problem_approach },
  { value: "word_memorization", label: TUTOR_STUCK_LABELS.word_memorization },
  { value: "careless_mistake", label: TUTOR_STUCK_LABELS.careless_mistake },
  { value: "from_zero", label: TUTOR_STUCK_LABELS.from_zero },
];

const TUTOR_STYLE_CHOICES: readonly SelectChoice<ExplanationStyle>[] = [
  { value: "gentle_analogy", label: TUTOR_STYLE_LABELS.gentle_analogy },
  { value: "step_by_step", label: TUTOR_STYLE_LABELS.step_by_step },
  { value: "visual_table", label: TUTOR_STYLE_LABELS.visual_table },
];

const TUTOR_NOTE_CHOICES: readonly SelectChoice<string>[] = [
  { value: "", label: "特になし（おまかせ）" },
  { value: "定期テストが近い", label: "定期テストが近い" },
  {
    value: "子どもに説明するコツを知りたい",
    label: "子どもに説明するコツを知りたい",
  },
  {
    value: "テストで応用問題だけ落とす",
    label: "テストで応用問題だけ落とす",
  },
];

const AUTO_DOMAIN_CHOICES: readonly SelectChoice<AutomationDomain>[] = [
  { value: "roster_comms", label: AUTOMATION_DOMAIN_LABELS.roster_comms },
  { value: "spreadsheet_ops", label: AUTOMATION_DOMAIN_LABELS.spreadsheet_ops },
  { value: "event_ops", label: AUTOMATION_DOMAIN_LABELS.event_ops },
  { value: "content_docs", label: AUTOMATION_DOMAIN_LABELS.content_docs },
  { value: "dev_mcp", label: AUTOMATION_DOMAIN_LABELS.dev_mcp },
];

const AUTO_SCALE_CHOICES: readonly SelectChoice<TeamScale>[] = [
  { value: "solo", label: AUTOMATION_SCALE_LABELS.solo },
  { value: "small_team", label: AUTOMATION_SCALE_LABELS.small_team },
  { value: "organization", label: AUTOMATION_SCALE_LABELS.organization },
];

const AUTO_TOOL_CHOICES: readonly SelectChoice<CurrentTool>[] = [
  { value: "paper_chat", label: AUTOMATION_TOOL_LABELS.paper_chat },
  { value: "excel_sheets", label: AUTOMATION_TOOL_LABELS.excel_sheets },
  { value: "google_forms", label: AUTOMATION_TOOL_LABELS.google_forms },
  { value: "manual_code", label: AUTOMATION_TOOL_LABELS.manual_code },
];

const AUTO_COMFORT_CHOICES: readonly SelectChoice<TechComfort>[] = [
  { value: "no_code", label: AUTOMATION_COMFORT_LABELS.no_code },
  { value: "ai_assisted", label: AUTOMATION_COMFORT_LABELS.ai_assisted },
  { value: "developer", label: AUTOMATION_COMFORT_LABELS.developer },
];

const AUTO_BUDGET_CHOICES: readonly SelectChoice<BudgetPolicy>[] = [
  { value: "free_first", label: AUTOMATION_BUDGET_LABELS.free_first },
  { value: "low_monthly", label: AUTOMATION_BUDGET_LABELS.low_monthly },
  {
    value: "efficiency_first",
    label: AUTOMATION_BUDGET_LABELS.efficiency_first,
  },
];

const AUTO_NOTE_CHOICES: readonly SelectChoice<string>[] = [
  { value: "", label: "特になし（おまかせ）" },
  {
    value: "スマホだけで完結できるようにしたい",
    label: "スマホだけで完結できるようにしたい",
  },
  {
    value: "ITが苦手な人にも引き継ぎたい",
    label: "ITが苦手な人にも引き継ぎたい",
  },
  {
    value: "個人情報を扱うので安全面が心配",
    label: "個人情報を扱うので安全面が心配",
  },
];

const LIFE_TOPIC_CHOICES: readonly SelectChoice<LifeTopic>[] = [
  { value: "career", label: LIFE_TOPIC_LABELS.career },
  { value: "relationships", label: LIFE_TOPIC_LABELS.relationships },
  { value: "future_money", label: LIFE_TOPIC_LABELS.future_money },
  { value: "purpose", label: LIFE_TOPIC_LABELS.purpose },
  { value: "burnout", label: LIFE_TOPIC_LABELS.burnout },
];

const LIFE_LOAD_CHOICES: readonly SelectChoice<EmotionalLoad>[] = [
  { value: "curious", label: LIFE_LOAD_LABELS.curious },
  { value: "stuck", label: LIFE_LOAD_LABELS.stuck },
  { value: "heavy", label: LIFE_LOAD_LABELS.heavy },
  { value: "exhausted", label: LIFE_LOAD_LABELS.exhausted },
];

const LIFE_GOAL_CHOICES: readonly SelectChoice<CounselingGoal>[] = [
  { value: "organize_thoughts", label: LIFE_GOAL_LABELS.organize_thoughts },
  { value: "compare_options", label: LIFE_GOAL_LABELS.compare_options },
  { value: "just_listen", label: LIFE_GOAL_LABELS.just_listen },
  { value: "tiny_step", label: LIFE_GOAL_LABELS.tiny_step },
];

const LIFE_NOTE_CHOICES: readonly SelectChoice<string>[] = [
  { value: "", label: "特になし（おまかせ）" },
  { value: "誰にもまだ話せていない", label: "誰にもまだ話せていない" },
  {
    value: "今は大きな決断はしたくない",
    label: "今は大きな決断はしたくない",
  },
  {
    value: "少し前向きに考え始めている",
    label: "少し前向きに考え始めている",
  },
];

const RUNNING_STEPS: readonly ChatStep[] = [
  "ask_category",
  "ask_distance",
  "ask_level",
  "ask_season_best",
  "ask_weekly_mileage",
  "ask_race_timeline",
  "ask_sessions",
  "ask_schedule",
  "ask_quality_sessions",
  "ask_quality_mix",
  "ask_fatigue",
  "ask_discomfort",
  "ask_training_env",
  "ask_focus_challenge",
  "ask_note",
];

const QUICK_RUNNING_STEPS: readonly ChatStep[] = [
  "ask_category",
  "ask_distance",
  "ask_level",
  "ask_sessions",
  "ask_fatigue",
  "ask_note",
];

const TUTOR_URGENCY_CHOICES: readonly SelectChoice<TutorUrgency>[] = [
  { value: "exam_tomorrow", label: TUTOR_URGENCY_LABELS.exam_tomorrow },
  { value: "exam_soon", label: TUTOR_URGENCY_LABELS.exam_soon },
  { value: "homework", label: TUTOR_URGENCY_LABELS.homework },
  { value: "regular", label: TUTOR_URGENCY_LABELS.regular },
];

const TUTOR_LEVEL_CHOICES: readonly SelectChoice<TutorCurrentLevel>[] = [
  { value: "beginner", label: TUTOR_LEVEL_LABELS.beginner },
  { value: "shaky", label: TUTOR_LEVEL_LABELS.shaky },
  { value: "apply_gap", label: TUTOR_LEVEL_LABELS.apply_gap },
];

const AUTO_FREQUENCY_CHOICES: readonly SelectChoice<TaskFrequency>[] = [
  { value: "daily", label: AUTOMATION_FREQUENCY_LABELS.daily },
  { value: "weekly", label: AUTOMATION_FREQUENCY_LABELS.weekly },
  { value: "monthly", label: AUTOMATION_FREQUENCY_LABELS.monthly },
  {
    value: "event_irregular",
    label: AUTOMATION_FREQUENCY_LABELS.event_irregular,
  },
];

const AUTO_RISK_CHOICES: readonly SelectChoice<DataRiskLevel>[] = [
  { value: "pii_money", label: AUTOMATION_RISK_LABELS.pii_money },
  { value: "external_comms", label: AUTOMATION_RISK_LABELS.external_comms },
  { value: "internal_only", label: AUTOMATION_RISK_LABELS.internal_only },
  { value: "public_ok", label: AUTOMATION_RISK_LABELS.public_ok },
];

const LIFE_ENERGY_CHOICES: readonly SelectChoice<LifeEnergyFoundation>[] = [
  { value: "solid", label: LIFE_ENERGY_LABELS.solid },
  { value: "low_sleep", label: LIFE_ENERGY_LABELS.low_sleep },
  {
    value: "foundation_slipping",
    label: LIFE_ENERGY_LABELS.foundation_slipping,
  },
];

const TUTOR_STEPS: readonly ChatStep[] = [
  "ask_tutor_subject",
  "ask_tutor_topic",
  "ask_tutor_stuck",
  "ask_tutor_style",
  "ask_tutor_urgency",
  "ask_tutor_level",
  "ask_tutor_note",
];

const AUTO_STEPS: readonly ChatStep[] = [
  "ask_auto_domain",
  "ask_auto_scale",
  "ask_auto_tool",
  "ask_auto_pain",
  "ask_auto_comfort",
  "ask_auto_budget",
  "ask_auto_frequency",
  "ask_auto_risk",
  "ask_auto_note",
];

const LIFE_STEPS: readonly ChatStep[] = [
  "ask_life_topic",
  "ask_life_load",
  "ask_life_energy",
  "ask_life_worry",
  "ask_life_goal",
  "ask_life_tone",
  "ask_life_note",
];

const STEP_GROUPS: readonly (readonly ChatStep[])[] = [
  RUNNING_STEPS,
  TUTOR_STEPS,
  AUTO_STEPS,
  LIFE_STEPS,
];

const QUICK_TUTOR_STEPS: readonly ChatStep[] = [
  "ask_tutor_subject",
  "ask_tutor_topic",
  "ask_tutor_stuck",
  "ask_tutor_note",
];

const QUICK_AUTO_STEPS: readonly ChatStep[] = [
  "ask_auto_domain",
  "ask_auto_tool",
  "ask_auto_pain",
  "ask_auto_budget",
  "ask_auto_note",
];

const CATEGORY_AUTO_STEPS: readonly ChatStep[] = [
  "ask_auto_pain",
  "ask_auto_scale",
  "ask_auto_tool",
  "ask_auto_comfort",
  "ask_auto_budget",
  "ask_auto_frequency",
  "ask_auto_risk",
  "ask_auto_note",
];

const CATEGORY_QUICK_AUTO_STEPS: readonly ChatStep[] = [
  "ask_auto_pain",
  "ask_auto_tool",
  "ask_auto_budget",
  "ask_auto_note",
];

const QUICK_LIFE_STEPS: readonly ChatStep[] = [
  "ask_life_topic",
  "ask_life_load",
  "ask_life_worry",
  "ask_life_note",
];

const QUICK_STEP_GROUPS: readonly (readonly ChatStep[])[] = [
  QUICK_RUNNING_STEPS,
  QUICK_TUTOR_STEPS,
  QUICK_AUTO_STEPS,
  QUICK_LIFE_STEPS,
];

const FULL_STEPS_BY_ROLE: Readonly<Record<ShiftRoleId, readonly ChatStep[]>> = {
  "running-coach": RUNNING_STEPS,
  "whyly-tutor": TUTOR_STEPS,
  "automation-engineer": AUTO_STEPS,
  "life-counselor": LIFE_STEPS,
};

const QUICK_STEPS_BY_ROLE: Readonly<Record<ShiftRoleId, readonly ChatStep[]>> =
  {
    "running-coach": QUICK_RUNNING_STEPS,
    "whyly-tutor": QUICK_TUTOR_STEPS,
    "automation-engineer": QUICK_AUTO_STEPS,
    "life-counselor": QUICK_LIFE_STEPS,
  };

function getStepGroupForDepth(
  step: ChatStep,
  depth: IntakeDepth,
  categoryId?: AutomationCategoryId | null,
): readonly ChatStep[] | null {
  if (categoryId && CATEGORY_AUTO_STEPS.includes(step)) {
    return depth === "quick" ? CATEGORY_QUICK_AUTO_STEPS : CATEGORY_AUTO_STEPS;
  }
  const preferredGroups = depth === "quick" ? QUICK_STEP_GROUPS : STEP_GROUPS;
  for (const group of preferredGroups) {
    if (group.includes(step)) {
      return group;
    }
  }
  if (depth === "quick") {
    for (const group of STEP_GROUPS) {
      if (group.includes(step)) {
        return group;
      }
    }
  }
  return null;
}

function getNextStepInFlow(
  currentStep: ChatStep,
  depth: IntakeDepth,
  categoryId?: AutomationCategoryId | null,
): ChatStep | null {
  const group = getStepGroupForDepth(currentStep, depth, categoryId);
  if (!group) {
    return null;
  }
  const index = group.indexOf(currentStep);
  if (index === -1 || index + 1 >= group.length) {
    return null;
  }
  return group[index + 1] ?? null;
}

export function getIntakeQuestionCounts(
  roleId: ShiftRoleId | null,
  categoryId?: AutomationCategoryId | null,
): IntakeQuestionCounts | null {
  if (roleId === null) {
    return null;
  }
  if (roleId === "automation-engineer" && categoryId) {
    return {
      quick: CATEGORY_QUICK_AUTO_STEPS.length,
      detailed: CATEGORY_AUTO_STEPS.length,
    };
  }
  const quickGroup = QUICK_STEPS_BY_ROLE[roleId];
  const detailedGroup = FULL_STEPS_BY_ROLE[roleId];
  if (!quickGroup || !detailedGroup) {
    return null;
  }
  return {
    quick: quickGroup.length,
    detailed: detailedGroup.length,
  };
}

const FALLBACK_UNKNOWN_LEVEL: SelectChoice<string> = {
  value: "わからない（まずは基礎から）",
  label: "わからない・これから測る",
};

const LEVEL_PRESET_MAP: Readonly<
  Record<RunnerCategory, Readonly<Record<TargetDistance, readonly string[]>>>
> = {
  middle_school: {
    "1500m": [
      "1500m 5分30秒〜6分台",
      "1500m 4分50秒〜5分30秒",
      "1500m 4分30秒〜4分50秒",
      "1500m 4分30秒切り",
    ],
    "3000m": [
      "3000m 12分以上（始めたばかり）",
      "3000m 10分40秒〜12分",
      "3000m 9分50秒〜10分40秒",
      "3000m 9分50秒切り",
    ],
    "5000m": [
      "5000m 22分以上（マイペース）",
      "5000m 19分〜22分",
      "5000m 17分30秒〜19分",
      "5000m 17分30秒切り",
    ],
    "10km": [
      "普段ジョグはキロ6分前後",
      "普段ジョグはキロ5分15秒〜5分45秒",
      "普段ジョグはキロ4分45秒〜5分15秒",
      "10km 42分前後まで走れる",
    ],
    half: [
      "普段ジョグはキロ6分前後（無理なく完走）",
      "普段ジョグはキロ5分30秒前後",
      "普段ジョグはキロ5分前後",
      "10kmを50分前後で走れる",
    ],
    full: [
      "普段ジョグはキロ6分30秒前後（基礎づくり）",
      "普段ジョグはキロ5分45秒前後",
      "普段ジョグはキロ5分15秒前後",
      "まずは短めの距離から慣らしたい",
    ],
  },
  high_school: {
    "1500m": [
      "1500m 5分以上（基礎から）",
      "1500m 4分30秒〜5分",
      "1500m 4分10秒〜4分30秒",
      "1500m 4分10秒切り",
    ],
    "3000m": [
      "3000m 11分以上（基礎から）",
      "3000m 10分〜11分",
      "3000m 9分20秒〜10分",
      "3000m 9分20秒切り",
    ],
    "5000m": [
      "5000m 19分以上（基礎から）",
      "5000m 17分〜19分",
      "5000m 15分50秒〜17分",
      "5000m 15分50秒切り",
    ],
    "10km": [
      "10km 45分以上（基礎から）",
      "10km 38分〜45分",
      "10km 34分〜38分",
      "10km 34分切り",
    ],
    half: [
      "ハーフ 1時間45分以上（完走・基礎）",
      "ハーフ 1時間30分〜1時間45分",
      "ハーフ 1時間20分〜1時間30分",
      "ハーフ 1時間20分切り",
    ],
    full: [
      "普段ジョグはキロ5分30秒〜6分（完走目標）",
      "普段ジョグはキロ5分前後",
      "フル 3時間30分前後",
      "フル 3時間切りを目指す",
    ],
  },
  citizen: {
    "1500m": [
      "1500m 6分以上（マイペース）",
      "1500m 5分15秒〜6分",
      "1500m 4分40秒〜5分15秒",
      "1500m 4分40秒切り",
    ],
    "3000m": [
      "3000m 14分以上（マイペース）",
      "3000m 12分〜14分",
      "3000m 10分30秒〜12分",
      "3000m 10分30秒切り",
    ],
    "5000m": [
      "5000m 27分以上（マイペース）",
      "5000m 23分〜27分",
      "5000m 20分〜23分",
      "5000m 20分切り",
    ],
    "10km": [
      "10km 60分以上（キロ6分〜）",
      "10km 50〜55分（キロ5分〜5分半）",
      "10km 42〜48分（キロ4分15秒〜4分50秒）",
      "10km 40分切り〜42分",
    ],
    half: [
      "ハーフ 2時間10分以上（完走目標）",
      "ハーフ 1時間50分〜2時間10分",
      "ハーフ 1時間35分〜1時間50分",
      "ハーフ 1時間35分切り",
    ],
    full: [
      "フル 完走〜サブ5目標",
      "フル サブ4.5（4時間15分〜4時間30分）",
      "フル サブ4（3時間50分〜4時間15分）",
      "フル サブ3.5〜サブ3目標",
    ],
  },
};

function makeMessageId(seq: number): string {
  return `msg-${seq}`;
}

type DraftMessage =
  | { readonly sender: "coach"; readonly kind: "text"; readonly text: string }
  | {
      readonly sender: "coach";
      readonly kind: "coming_soon";
      readonly role: ShiftRole;
    }
  | {
      readonly sender: "coach";
      readonly kind: "deliverable";
      readonly deliverable: ChatDeliverable;
    }
  | {
      readonly sender: "coach";
      readonly kind: "error";
      readonly messages: readonly string[];
    }
  | { readonly sender: "user"; readonly kind: "text"; readonly text: string };

function appendMessages(
  state: ChatState,
  draftMessages: readonly DraftMessage[],
): { readonly messages: readonly ChatMessage[]; readonly nextSeq: number } {
  let seq = state.nextMessageSeq;
  const created: ChatMessage[] = draftMessages.map((item) => {
    const id = makeMessageId(seq);
    seq += 1;
    return { ...item, id } as ChatMessage;
  });

  return {
    messages: [...state.messages, ...created],
    nextSeq: seq,
  };
}

const EMPTY_ROLES_PROMPT_TEXT =
  "こんにちは、たっちゃんです。今は出勤できるシフトがないみたいです。少し時間をおいてまた覗いてみてください。";

function getRoleEntry(roleId: ShiftRoleId): {
  readonly step: ChatStep;
  readonly greeting: string;
} {
  switch (roleId) {
    case "running-coach":
      return {
        step: "ask_category",
        greeting:
          "わかりました。追い込みすぎず、長く楽しく伸ばせる週間メニューを一緒に組み立てましょう。まず、今の区分はどれですかね？",
      };
    case "whyly-tutor":
      return {
        step: "ask_tutor_subject",
        greeting:
          "わかりました。中学生向けに、答えをいきなり出すのではなく『なぜそうなるのか』を一緒にほどいていきましょう。どの教科で引っかかってますか？",
      };
    case "automation-engineer":
      return {
        step: "ask_auto_domain",
        greeting:
          "わかりました。現場でちゃんと続くシンプルな仕組みを、話しながら一緒に設計しましょう。まず、どのあたりをラクにしたいですか？",
      };
    case "life-counselor":
      return {
        step: "ask_life_topic",
        greeting:
          "話してくれてありがとうございます。正解ってひとつじゃないと思うので、押し付けずに今の状況を一緒に整理しましょう。まずはどのテーマに近いですかね？",
      };
  }
}

function getRestartLabel(roleId: ShiftRoleId | null): string {
  switch (roleId) {
    case "whyly-tutor":
      return "別の単元で質問する";
    case "automation-engineer":
      return "別の課題で相談する";
    case "life-counselor":
      return "別のテーマで相談する";
    default:
      return "条件を変えてやり直す";
  }
}

function getCopyLabel(
  roleId: ShiftRoleId | null,
  copyStatus: CopyStatus,
): string {
  if (copyStatus === "copied") {
    return "コピーしました";
  }
  switch (roleId) {
    case "whyly-tutor":
      return "解説をコピー";
    case "automation-engineer":
      return "設計メモをコピー";
    case "life-counselor":
      return "整理メモをコピー";
    default:
      return "メニューをコピー";
  }
}

function getPreviousIntakeStep(
  step: ChatStep,
  depth: IntakeDepth = "detailed",
  categoryId?: AutomationCategoryId | null,
): ChatStep | null {
  const group = getStepGroupForDepth(step, depth, categoryId);
  if (!group) {
    return null;
  }
  const index = group.indexOf(step);
  if (index > 0) {
    return group[index - 1] ?? null;
  }
  return null;
}

function getStepPromptText(step: ChatStep, state: ChatState): string {
  switch (step) {
    case "ask_distance":
      return "どの種目・距離に向けて練習してますか？";
    case "ask_level":
      return "今の走力に近いものを選んでもらえますか？（わからなければおまかせでも大丈夫です）";
    case "ask_season_best":
      return "今季のシーズンベスト（または直近のベストタイム）はありますか？（ペース目安の精度が上がります）";
    case "ask_weekly_mileage":
      return "毎週どのくらいの距離を走っていますか？";
    case "ask_race_timeline":
      return "目標のレースや記録会まで、どれくらいありますか？（時期でメニューの組む強さが変わります）";
    case "ask_sessions":
      return "なるほど、だいたいイメージできました。無理なく走れそうなのは週に何回くらいですかね？";
    case "ask_schedule":
      return "練習しやすい曜日や配分はどれに近いですか？（ロング走やポイント練習の配置に合わせます）";
    case "ask_quality_sessions":
      return "そのうち、ポイント練習（しっかり刺激を入れる日）は週に何回くらいにしたいですか？";
    case "ask_quality_mix":
      return "ポイント練習の内訳イメージはどれに近いですか？（ピーキングファネルで速め＋遅めをバランスよく組めます）";
    case "ask_fatigue":
      return "今の脚や体の疲れ具合はどうですか？";
    case "ask_discomfort":
      return "気になる違和感や張りが出ている部位はありますか？";
    case "ask_training_env":
      return "普段の練習環境や1回の時間に近いものを選べますか？";
    case "ask_focus_challenge":
      return "今いちばん伸ばしたい・解決したい課題はどれに近いですか？";
    case "ask_note":
      return "最後に、特に伝えておきたいことはありますか？選んだらすぐ週間メニューを組み立てます。";
    case "ask_tutor_topic":
      return "どの単元・テーマが気になってますか？（一覧になければ自由入力もできます）";
    case "ask_tutor_stuck":
      return "一番しっくりこない・止まりやすいのはどのあたりですかね？";
    case "ask_tutor_style":
      return "どんな進め方で解説すると入りやすそうですか？";
    case "ask_tutor_urgency":
      return "いつまでに理解したいですか？（時期に合わせて絞り込みます）";
    case "ask_tutor_level":
      return "今の理解度に近いのはどれですかね？";
    case "ask_tutor_note":
      return "最後に、補足しておきたいことがあれば選んでみてください。選んだら解説をまとめます。";
    case "ask_auto_scale":
      return "どのくらいの規模で使う想定ですかね？";
    case "ask_auto_tool":
      return "今は主にどんなやり方で回してますか？";
    case "ask_auto_pain": {
      const cat = findAutomationCategoryById(state?.selectedCategoryId);
      return (
        cat?.painQuestionLabel ??
        "一番ラクにしたい困りごとはどれに近いですか？（なければ自由入力でも大丈夫です）"
      );
    }
    case "ask_auto_comfort":
      return "作るときの進め方としては、どれが一番近いですかね？";
    case "ask_auto_budget":
      return "コスト面の方針はどれが合いますか？";
    case "ask_auto_frequency":
      return "その作業はどれくらいの頻度で発生しますか？（自動化すべきか引き算の目安になります）";
    case "ask_auto_risk":
      return "扱う情報には個人情報・お金・社外連絡などがありますか？";
    case "ask_auto_note":
      return "最後に、制約や気になっていることがあれば教えてください。すぐ設計メモを作ります。";
    case "ask_life_load":
      return "今の気持ちの重さとしては、どれが一番近いですかね？";
    case "ask_life_energy":
      return state.lifeDraft.emotionalLoad === "exhausted"
        ? "教えてくれてありがとうございます。ちなみに、睡眠や食欲など生活の土台はどうですか？"
        : "あわせて、睡眠や食欲など生活の土台は保てていますか？";
    case "ask_life_worry":
      return isHighDistressContext(state.lifeDraft)
        ? "教えてくれてありがとうございます。まずは回復を最優先で整理しますね。今一番ひっかかっていることはどれですか？（無理に詳しく書かなくても大丈夫です）"
        : "今一番ひっかかっていることはどれに近いですか？（なければ自由入力でも大丈夫です）";
    case "ask_life_goal":
      return "今日はどうなったら少しラクになりそうですかね？";
    case "ask_life_tone":
      return "どんな返し方で話すと落ち着けそうですか？";
    case "ask_life_note":
      return "最後に、背景や補足があれば教えてください。選んだら整理ノートにまとめます。";
    default:
      return "続けて選んでみてください。";
  }
}

export function resolveInitialRoleFromSearch(
  search: string,
  roles: readonly ShiftRole[],
): ShiftRoleId | null {
  if (!search) {
    return null;
  }
  const params = new URLSearchParams(search);
  const values = params.getAll("role");
  if (values.length !== 1) {
    return null;
  }
  const candidate = values[0]?.trim();
  if (!candidate) {
    return null;
  }
  const matched = roles.find((role) => role.id === candidate);
  return matched ? matched.id : null;
}

export function buildUrlWithRole(
  pathname: string,
  search: string,
  hash: string,
  roleId: ShiftRoleId | null,
): string {
  const params = new URLSearchParams(search);
  if (roleId === null) {
    if (!params.has("role")) {
      return `${pathname}${search}${hash}`;
    }
    params.delete("role");
  } else {
    params.set("role", roleId);
  }
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}

export function createInitialChatState(
  roles: readonly ShiftRole[],
  initialRoleId: ShiftRoleId | null = null,
): ChatState {
  const initialMessages: readonly ChatMessage[] =
    roles.length === 0
      ? [
          {
            id: makeMessageId(1),
            sender: "coach",
            kind: "text",
            text: EMPTY_ROLES_PROMPT_TEXT,
          },
        ]
      : [];
  const baseState: ChatState = {
    step: "select_role",
    selectedRoleId: null,
    intakeDepth: "detailed",
    runningDraft: DEFAULT_RUNNING_COACH_REQUEST,
    tutorDraft: DEFAULT_WHYLY_TUTOR_REQUEST,
    automationDraft: DEFAULT_AUTOMATION_ENGINEER_REQUEST,
    lifeDraft: DEFAULT_LIFE_COUNSELOR_REQUEST,
    messages: initialMessages,
    pendingEffect: null,
    pendingIntroText: null,
    lastError: [],
    isCustomInputOpen: false,
    nextMessageSeq: initialMessages.length + 1,
  };
  if (initialRoleId === null) {
    return baseState;
  }
  const matched = roles.find((role) => role.id === initialRoleId);
  if (!matched) {
    return baseState;
  }
  return applyQuickReply(
    baseState,
    { kind: "select_role", roleId: matched.id, label: matched.title },
    roles,
  ).state;
}

export function buildLevelPresets(
  category: RunnerCategory,
  distance: TargetDistance,
): readonly SelectChoice<string>[] {
  return [
    ...LEVEL_PRESET_MAP[category][distance].map((text) => ({
      value: text,
      label: text,
    })),
    FALLBACK_UNKNOWN_LEVEL,
  ];
}

export function startAutomationCategory(
  state: ChatState,
  categoryId: AutomationCategoryId,
): ChatState {
  const category = findAutomationCategoryById(categoryId);
  if (!category) {
    return state;
  }
  const appended = appendMessages(state, [
    { sender: "user", kind: "text", text: category.title },
    {
      sender: "coach",
      kind: "text",
      text: `${category.summary} ${category.painQuestionLabel}`,
    },
  ]);
  return {
    ...state,
    step: "ask_auto_pain",
    selectedRoleId: "automation-engineer",
    selectedCategoryId: category.id,
    intakeDepth: "quick",
    automationDraft: {
      ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      domain: category.defaultDomain,
      intent: category.id,
    },
    messages: appended.messages,
    nextMessageSeq: appended.nextSeq,
    pendingEffect: null,
    pendingIntroText: null,
    lastError: [],
    isCustomInputOpen: false,
  };
}

export function getIntakeProgress(
  step: ChatStep,
  depth: IntakeDepth = "detailed",
  categoryId?: AutomationCategoryId | null,
): IntakeProgress | null {
  const group = getStepGroupForDepth(step, depth, categoryId);
  if (!group) {
    return null;
  }
  const index = group.indexOf(step);
  if (index !== -1) {
    return { current: index + 1, total: group.length };
  }
  return null;
}

export function canGoBackOneStep(
  step: ChatStep,
  depth: IntakeDepth = "detailed",
  categoryId?: AutomationCategoryId | null,
): boolean {
  return getPreviousIntakeStep(step, depth, categoryId) !== null;
}

export function setIntakeDepth(
  state: ChatState,
  depth: IntakeDepth,
): ChatState {
  if (state.intakeDepth === depth) {
    return state;
  }
  if (depth === "detailed" || state.selectedRoleId === null) {
    return { ...state, intakeDepth: depth };
  }
  const fullGroup =
    state.selectedRoleId === "automation-engineer" && state.selectedCategoryId
      ? CATEGORY_AUTO_STEPS
      : FULL_STEPS_BY_ROLE[state.selectedRoleId];
  const quickGroup =
    state.selectedRoleId === "automation-engineer" && state.selectedCategoryId
      ? CATEGORY_QUICK_AUTO_STEPS
      : QUICK_STEPS_BY_ROLE[state.selectedRoleId];
  const currentFullIndex = fullGroup.indexOf(state.step);
  if (currentFullIndex === -1 || quickGroup.includes(state.step)) {
    return { ...state, intakeDepth: depth };
  }
  let nextQuickStep: ChatStep | null = null;
  for (let i = currentFullIndex + 1; i < fullGroup.length; i += 1) {
    const candidate = fullGroup[i];
    if (candidate && quickGroup.includes(candidate)) {
      nextQuickStep = candidate;
      break;
    }
  }
  if (nextQuickStep === null) {
    nextQuickStep = quickGroup[quickGroup.length - 1] ?? state.step;
  }
  const appended = appendMessages(state, [
    {
      sender: "coach",
      kind: "text",
      text: `「さくっと版」に切り替えました。${getStepPromptText(nextQuickStep, state)}`,
    },
  ]);
  return {
    ...state,
    intakeDepth: depth,
    step: nextQuickStep,
    messages: appended.messages,
    nextMessageSeq: appended.nextSeq,
    isCustomInputOpen: false,
  };
}

export function getCustomInputConfig(step: ChatStep): CustomInputConfig | null {
  switch (step) {
    case "ask_level":
      return {
        label: "現在の走力（タイムや普段のペース）",
        placeholder: "例: 3000m 10分30秒 / 普段ジョグはキロ5分30秒",
        maxLength: MAX_CURRENT_LEVEL_LENGTH,
        multiline: false,
        emptyError:
          "現在の走力（タイムや普段のペース）を入力するか、選択肢から選んでください。",
        maxLengthError: `現在の走力は${MAX_CURRENT_LEVEL_LENGTH}文字以内で入力してください。`,
      };
    case "ask_season_best":
      return {
        label: "シーズンベスト（任意）",
        placeholder: "例: 10km 38分40秒 / 5000m 17分50秒 / ハーフ 1時間28分",
        maxLength: MAX_SEASON_BEST_LENGTH,
        multiline: false,
        emptyError:
          "シーズンベストを入力するか、「まだない・分からない」を選んでください。",
        maxLengthError: `シーズンベストは${MAX_SEASON_BEST_LENGTH}文字以内で入力してください。`,
      };
    case "ask_note":
      return {
        label: "ひとこと相談の内容",
        placeholder: "例: 2週間後に記録会がある / 最近ふくらはぎが少し張り気味",
        maxLength: MAX_NOTE_LENGTH,
        multiline: true,
        emptyError:
          "相談内容を入力するか、選択肢から「特になし（おまかせ）」を選んでください。",
        maxLengthError: `ひとこと相談は${MAX_NOTE_LENGTH}文字以内で入力してください。`,
      };
    case "ask_tutor_topic":
      return {
        label: "質問したい単元・テーマ",
        placeholder: "例: 一次関数の変域 / 関係代名詞のwhoとwhich",
        maxLength: MAX_TUTOR_TOPIC_LENGTH,
        multiline: false,
        emptyError: "単元・テーマを入力するか、選択肢から選んでください。",
        maxLengthError: `単元・テーマは${MAX_TUTOR_TOPIC_LENGTH}文字以内で入力してください。`,
      };
    case "ask_tutor_note":
      return {
        label: "補足・つまずいていること",
        placeholder: "例: 式の立て方までは分かるけど符号でミスする",
        maxLength: MAX_TUTOR_NOTE_LENGTH,
        multiline: true,
        emptyError:
          "補足を入力するか、選択肢から「特になし（おまかせ）」を選んでください。",
        maxLengthError: `ひとこと相談は${MAX_TUTOR_NOTE_LENGTH}文字以内で入力してください。`,
      };
    case "ask_auto_pain":
      return {
        label: "一番の困りごと",
        placeholder: "例: 毎週の出欠連絡をExcelにまとめる作業をなくしたい",
        maxLength: MAX_PAIN_POINT_LENGTH,
        multiline: false,
        emptyError: "困りごとを入力するか、選択肢から選んでください。",
        maxLengthError: `困りごとは${MAX_PAIN_POINT_LENGTH}文字以内で入力してください。`,
      };
    case "ask_auto_note":
      return {
        label: "制約や希望（任意）",
        placeholder: "例: Googleアカウントは使える / 月末に2時間かかる",
        maxLength: MAX_AUTOMATION_NOTE_LENGTH,
        multiline: true,
        emptyError:
          "内容を入力するか、選択肢から「特になし（おまかせ）」を選んでください。",
        maxLengthError: `ひとこと相談は${MAX_AUTOMATION_NOTE_LENGTH}文字以内で入力してください。`,
      };
    case "ask_life_worry":
      return {
        label: "いま一番ひっかかっていること",
        placeholder: "例: 今の働き方を続けるべきか、気持ちと状況を整理したい",
        maxLength: MAX_LIFE_WORRY_LENGTH,
        multiline: true,
        emptyError: "相談内容を入力するか、選択肢から選んでください。",
        maxLengthError: `相談内容は${MAX_LIFE_WORRY_LENGTH}文字以内で入力してください。`,
      };
    case "ask_life_note":
      return {
        label: "補足・背景（任意）",
        placeholder: "例: まずは気持ちを落ち着けて整理したい",
        maxLength: MAX_LIFE_NOTE_LENGTH,
        multiline: true,
        emptyError:
          "補足を入力するか、選択肢から「特になし（おまかせ）」を選んでください。",
        maxLengthError: `補足は${MAX_LIFE_NOTE_LENGTH}文字以内で入力してください。`,
      };
    default:
      return null;
  }
}

function truncateChipLabel(raw: string, maxLength = 14): string {
  const normalized = raw.trim().replace(/\s+/g, " ");
  const chars = Array.from(normalized);
  if (chars.length <= maxLength) {
    return normalized;
  }
  return `${chars.slice(0, maxLength).join("")}…`;
}

function findChoiceLabel<T>(
  choices: readonly SelectChoice<T>[],
  value: T,
): string | null {
  return choices.find((choice) => choice.value === value)?.label ?? null;
}

function getSummaryChipLabelForStep(
  state: ChatState,
  step: ChatStep,
): string | null {
  switch (step) {
    case "ask_category":
      return findChoiceLabel(
        RUNNING_CATEGORY_CHOICES,
        state.runningDraft.runnerCategory,
      );
    case "ask_distance":
      return findChoiceLabel(
        RUNNING_DISTANCE_CHOICES,
        state.runningDraft.targetDistance,
      );
    case "ask_level":
      return state.runningDraft.currentLevel.trim()
        ? truncateChipLabel(state.runningDraft.currentLevel)
        : null;
    case "ask_season_best":
      return state.runningDraft.seasonBest?.trim()
        ? truncateChipLabel(state.runningDraft.seasonBest)
        : "ベスト未設定";
    case "ask_weekly_mileage":
      return WEEKLY_MILEAGE_LABELS[
        state.runningDraft.weeklyMileage ?? "unknown"
      ];
    case "ask_race_timeline":
      return RACE_TIMELINE_LABELS[state.runningDraft.raceTimeline ?? "none"];
    case "ask_sessions":
      return `週${state.runningDraft.weeklySessions}回`;
    case "ask_schedule":
      return PREFERRED_SCHEDULE_LABELS[
        state.runningDraft.preferredSchedule ?? "weekend_long"
      ];
    case "ask_quality_sessions":
      return QUALITY_SESSIONS_LABELS[
        state.runningDraft.qualitySessionsPerWeek ?? 2
      ];
    case "ask_quality_mix":
      return QUALITY_MIX_LABELS[state.runningDraft.qualityMix ?? "funnel_auto"];
    case "ask_fatigue":
      return findChoiceLabel(
        RUNNING_FATIGUE_CHOICES,
        state.runningDraft.fatigueLevel,
      );
    case "ask_discomfort":
      return DISCOMFORT_AREA_LABELS[
        state.runningDraft.discomfortArea ?? "none"
      ];
    case "ask_training_env":
      return TRAINING_ENV_LABELS[state.runningDraft.trainingEnv ?? "road"];
    case "ask_focus_challenge":
      return FOCUS_CHALLENGE_LABELS[
        state.runningDraft.focusChallenge ?? "consistency"
      ];
    case "ask_note":
      return state.runningDraft.note.trim()
        ? truncateChipLabel(state.runningDraft.note)
        : "おまかせ";
    case "ask_tutor_grade":
      return TUTOR_GRADE_LABELS[state.tutorDraft.grade];
    case "ask_tutor_subject":
      return TUTOR_SUBJECT_LABELS[state.tutorDraft.subject];
    case "ask_tutor_topic":
      return state.tutorDraft.topic.trim()
        ? truncateChipLabel(state.tutorDraft.topic)
        : null;
    case "ask_tutor_stuck":
      return TUTOR_STUCK_LABELS[state.tutorDraft.stuckPattern];
    case "ask_tutor_style":
      return TUTOR_STYLE_LABELS[state.tutorDraft.explanationStyle];
    case "ask_tutor_urgency":
      return TUTOR_URGENCY_LABELS[state.tutorDraft.tutorUrgency ?? "regular"];
    case "ask_tutor_level":
      return TUTOR_LEVEL_LABELS[state.tutorDraft.tutorLevel ?? "shaky"];
    case "ask_tutor_note":
      return state.tutorDraft.note.trim()
        ? truncateChipLabel(state.tutorDraft.note)
        : "おまかせ";
    case "ask_auto_domain":
      return AUTOMATION_DOMAIN_LABELS[state.automationDraft.domain];
    case "ask_auto_scale":
      return AUTOMATION_SCALE_LABELS[state.automationDraft.teamScale];
    case "ask_auto_tool":
      return AUTOMATION_TOOL_LABELS[state.automationDraft.currentTool];
    case "ask_auto_pain":
      return state.automationDraft.painPoint.trim()
        ? truncateChipLabel(state.automationDraft.painPoint)
        : null;
    case "ask_auto_comfort":
      return AUTOMATION_COMFORT_LABELS[state.automationDraft.techComfort];
    case "ask_auto_budget":
      return AUTOMATION_BUDGET_LABELS[state.automationDraft.budgetPolicy];
    case "ask_auto_frequency":
      return AUTOMATION_FREQUENCY_LABELS[
        state.automationDraft.frequency ?? "weekly"
      ];
    case "ask_auto_risk":
      return AUTOMATION_RISK_LABELS[
        state.automationDraft.dataRisk ?? "internal_only"
      ];
    case "ask_auto_note":
      return state.automationDraft.note.trim()
        ? truncateChipLabel(state.automationDraft.note)
        : "おまかせ";
    case "ask_life_topic":
      return LIFE_TOPIC_LABELS[state.lifeDraft.topic];
    case "ask_life_load":
      return LIFE_LOAD_LABELS[state.lifeDraft.emotionalLoad];
    case "ask_life_energy":
      return LIFE_ENERGY_LABELS[state.lifeDraft.lifeEnergy ?? "solid"];
    case "ask_life_worry":
      return state.lifeDraft.currentWorry.trim()
        ? truncateChipLabel(state.lifeDraft.currentWorry)
        : null;
    case "ask_life_goal":
      return LIFE_GOAL_LABELS[state.lifeDraft.goal];
    case "ask_life_tone":
      return LIFE_TONE_LABELS[state.lifeDraft.tone];
    case "ask_life_note":
      return state.lifeDraft.note.trim()
        ? truncateChipLabel(state.lifeDraft.note)
        : "おまかせ";
    default:
      return null;
  }
}

export function getIntakeSummaryChips(
  state: ChatState,
): readonly IntakeSummaryChip[] {
  const group = getStepGroupForDepth(
    state.step,
    state.intakeDepth,
    state.selectedCategoryId,
  );
  if (!group) {
    return [];
  }
  const index = group.indexOf(state.step);
  if (index === -1) {
    return [];
  }
  const chips: IntakeSummaryChip[] = [];
  for (let i = 0; i < index; i += 1) {
    const answeredStep = group[i];
    if (!answeredStep) {
      continue;
    }
    const label = getSummaryChipLabelForStep(state, answeredStep);
    if (label !== null) {
      chips.push({ step: answeredStep, label });
    }
  }
  return chips;
}

export function getGeneratingStatusText(roleId: ShiftRoleId | null): string {
  switch (roleId) {
    case "whyly-tutor":
      return "たっちゃんが「なぜそうなるか」の解説を組み立てています...";
    case "automation-engineer":
      return "たっちゃんがシンプルな仕組みづくりのメモを作っています...";
    case "life-counselor":
      return "たっちゃんが気持ちと選択肢の整理ノートをまとめています...";
    default:
      return "たっちゃんが週間メニューを組み立てています...";
  }
}

export function getGeneratingStatusPhases(
  roleId: ShiftRoleId | null,
): readonly string[] {
  return [
    getGeneratingStatusText(roleId),
    "選んだ条件に合わせて、無理なく使える形に整えています...",
    "仕上げています。もう少しかかります...",
  ];
}

export function getLatestDeliverable(
  messages: readonly ChatMessage[],
): DeliverableChatMessage | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message?.kind === "deliverable") {
      return message;
    }
  }
  return null;
}

export function formatDeliverableAsText(deliverable: ChatDeliverable): string {
  switch (deliverable.roleId) {
    case "running-coach":
      return formatPlanAsText(
        deliverable.restoredFromHistory ? null : deliverable.request,
        deliverable.response.plan,
      );
    case "whyly-tutor":
      return formatTutorPlanAsText(
        deliverable.request,
        deliverable.response.plan,
      );
    case "automation-engineer":
      return formatAutomationBlueprintAsText(
        deliverable.restoredFromHistory ? null : deliverable.request,
        deliverable.response.blueprint,
      );
    case "life-counselor":
      return formatLifeCounselorNoteAsText(
        deliverable.request,
        deliverable.response.note,
      );
  }
}

function buildLighterRunningRequest(
  request: RunningCoachRequest,
): AdjustmentPlan | null {
  if (request.fatigueLevel === "low") {
    return {
      nextEffect: {
        kind: "running-coach",
        request: { ...request, fatigueLevel: "moderate" },
      },
      userLabel: "もう少し軽めにする",
      coachIntro:
        "わかりました。疲労度を「ふつう」に合わせて、少し軽めに組み直しました。",
    };
  }
  if (request.fatigueLevel === "moderate") {
    return {
      nextEffect: {
        kind: "running-coach",
        request: { ...request, fatigueLevel: "high" },
      },
      userLabel: "もう少し軽めにする",
      coachIntro:
        "わかりました。疲労度を「疲れ気味」として、回復優先のメニューに組み直しました。",
    };
  }
  if (request.weeklySessions > MIN_WEEKLY_SESSIONS) {
    const nextSessions = request.weeklySessions - 1;
    return {
      nextEffect: {
        kind: "running-coach",
        request: { ...request, weeklySessions: nextSessions },
      },
      userLabel: "もう少し軽めにする",
      coachIntro: `わかりました。練習回数を週${nextSessions}回に減らして、さらに余裕を持たせて組み直しました。`,
    };
  }
  return null;
}

export function buildAdjustmentForDeliverable(
  pending: ShiftGenerateEffect,
): AdjustmentPlan | null {
  switch (pending.kind) {
    case "running-coach":
      return buildLighterRunningRequest(pending.request);
    case "whyly-tutor": {
      const adj = buildSimplerTutorRequest(pending.request);
      return adj
        ? {
            nextEffect: { kind: "whyly-tutor", request: adj.nextRequest },
            userLabel: adj.userLabel,
            coachIntro: adj.coachIntro,
          }
        : null;
    }
    case "automation-engineer": {
      const adj = buildSimplerAutomationRequest(pending.request);
      return adj
        ? {
            nextEffect: {
              kind: "automation-engineer",
              request: adj.nextRequest,
            },
            userLabel: adj.userLabel,
            coachIntro: adj.coachIntro,
          }
        : null;
    }
    case "life-counselor": {
      const adj = buildSimplerLifeRequest(pending.request);
      return adj
        ? {
            nextEffect: { kind: "life-counselor", request: adj.nextRequest },
            userLabel: adj.userLabel,
            coachIntro: adj.coachIntro,
          }
        : null;
    }
  }
}

interface FollowUpOptionSpec {
  readonly id: string;
  readonly label: string;
  readonly note: string;
  readonly coachIntro: string;
}

const FOLLOWUP_SPECS: Readonly<
  Record<ShiftRoleId, readonly FollowUpOptionSpec[]>
> = {
  "running-coach": [
    {
      id: "rc-short",
      label: "忙しい日の短縮版にする",
      note: "忙しい日でも続けられる20〜30分の短縮版を中心に組んでください。",
      coachIntro:
        "わかりました。忙しい日でも続けやすい20〜30分の短縮版を中心に組み直しました。",
    },
    {
      id: "rc-raceday",
      label: "当日のアップ・補給も知りたい",
      note: "練習やレース当日のアップ・補給・終わりのケアも添えてください。",
      coachIntro:
        "わかりました。当日のウォームアップ・補給・終わりのケアもあわせてまとめました。",
    },
    {
      id: "rc-4week",
      label: "4週間の見通しにする",
      note: "今週を1週目として、2〜4週目までの大まかなステップ（積み上げ→調整→本番/回復）の見通しを添えてください。",
      coachIntro:
        "わかりました。今週からの4週間の大まかな見通しもあわせて整理しました。",
    },
  ],
  "whyly-tutor": [
    {
      id: "wt-analogy",
      label: "たとえ話を増やす",
      note: "身近なたとえ話を多めにして、スッと入る言い方にしてください。",
      coachIntro:
        "わかりました。身近なたとえ話を多めにして、イメージしやすく言い換えました。",
    },
    {
      id: "wt-checklist",
      label: "テスト前の確認リストにする",
      note: "テスト前に5分で見直せる確認リストも最後に添えてください。",
      coachIntro:
        "わかりました。テスト前に5分で見直せる確認リストを添えてまとめました。",
    },
    {
      id: "wt-practice",
      label: "類題をもう1問ほしい",
      note: "確認ミニ問題とは別の類題（または考え方の確認問題）を1問と短い解説で添えてください。",
      coachIntro:
        "わかりました。理解を定着させる類題をもう1問、短い解説付きで添えました。",
    },
  ],
  "automation-engineer": [
    {
      id: "ae-handoff",
      label: "引き継ぎ用の1分メモを作る",
      note: "ITが苦手な人へ1分で説明して引き継げる手順メモを重点的に書いてください。",
      coachIntro:
        "わかりました。はじめての人へ1分で引き継げる手順メモを中心にまとめました。",
    },
    {
      id: "ae-checklist",
      label: "失敗しない確認リストにする",
      note: "導入前後に確認すべき注意点と、うまくいかない時の戻し方を添えてください。",
      coachIntro:
        "わかりました。導入前後の注意点とうまくいかない時の戻し方を添えて整理しました。",
    },
    {
      id: "ae-sheet",
      label: "シートの列設計まで書く",
      note: "スプレッドシートや表で作るときの具体的な列名・入力ルール例まで書いてください。",
      coachIntro:
        "わかりました。そのまま作れるシートの列名と入力ルール例も添えて整理しました。",
    },
  ],
  "life-counselor": [
    {
      id: "lc-one-step",
      label: "明日までの1つだけに絞る",
      note: "あれこれ広げず、明日までに無理なく試せる1つだけに絞ってください。",
      coachIntro:
        "わかりました。広げすぎず、明日までに無理なく試せる1つだけに絞りました。",
    },
    {
      id: "lc-opener",
      label: "誰かに話す切り出し方を作る",
      note: "信頼できる人に気持ちを伝えるときの、やわらかい最初の一言案も添えてください。",
      coachIntro:
        "わかりました。信頼できる人へ無理なく話しかける最初の一言案も添えました。",
    },
  ],
};

function trimToUtf16Limit(raw: string, maxLength: number): string {
  if (raw.length <= maxLength) {
    return raw;
  }
  const codePoints = Array.from(raw);
  while (codePoints.length > 0 && codePoints.join("").length > maxLength) {
    codePoints.pop();
  }
  return codePoints.join("");
}

function mergeBoundedNote(
  existing: string,
  addition: string,
  maxLength: number,
): string {
  const safeAddition = trimToUtf16Limit(addition, maxLength);
  const trimmedExisting = existing.trim();
  if (trimmedExisting.length === 0) {
    return safeAddition;
  }
  if (trimmedExisting.includes(safeAddition)) {
    return trimToUtf16Limit(trimmedExisting, maxLength);
  }
  if (safeAddition.length >= maxLength) {
    return safeAddition;
  }
  const codePoints = Array.from(trimmedExisting);
  while (codePoints.length > 0) {
    const candidateKept = codePoints.join("").trimEnd();
    const combined =
      candidateKept.length > 0
        ? `${candidateKept}\n${safeAddition}`
        : safeAddition;
    if (combined.length <= maxLength) {
      return combined;
    }
    codePoints.pop();
  }
  return safeAddition;
}

function getPendingNoteAndMaxLength(pending: ShiftGenerateEffect): {
  readonly note: string;
  readonly maxLength: number;
} {
  switch (pending.kind) {
    case "running-coach":
      return { note: pending.request.note, maxLength: MAX_NOTE_LENGTH };
    case "whyly-tutor":
      return { note: pending.request.note, maxLength: MAX_TUTOR_NOTE_LENGTH };
    case "automation-engineer":
      return {
        note: pending.request.note,
        maxLength: MAX_AUTOMATION_NOTE_LENGTH,
      };
    case "life-counselor":
      return { note: pending.request.note, maxLength: MAX_LIFE_NOTE_LENGTH };
  }
}

export function getFollowUpOptions(
  pending: ShiftGenerateEffect,
): readonly FollowUpOptionSpec[] {
  if (
    pending.kind === "life-counselor" &&
    isHighDistressContext(pending.request)
  ) {
    return [];
  }
  const { note } = getPendingNoteAndMaxLength(pending);
  return FOLLOWUP_SPECS[pending.kind].filter(
    (spec) => !note.includes(spec.note),
  );
}

export function buildFollowUpPlan(
  pending: ShiftGenerateEffect,
  followupId: string,
): AdjustmentPlan | null {
  const spec = getFollowUpOptions(pending).find(
    (item) => item.id === followupId,
  );
  if (!spec) {
    return null;
  }
  const { maxLength } = getPendingNoteAndMaxLength(pending);
  switch (pending.kind) {
    case "running-coach":
      return {
        nextEffect: {
          kind: "running-coach",
          request: {
            ...pending.request,
            note: mergeBoundedNote(pending.request.note, spec.note, maxLength),
          },
        },
        userLabel: spec.label,
        coachIntro: spec.coachIntro,
      };
    case "whyly-tutor":
      return {
        nextEffect: {
          kind: "whyly-tutor",
          request: {
            ...pending.request,
            ...(spec.id === "wt-analogy"
              ? { explanationStyle: "gentle_analogy" as const }
              : {}),
            note: mergeBoundedNote(pending.request.note, spec.note, maxLength),
          },
        },
        userLabel: spec.label,
        coachIntro: spec.coachIntro,
      };
    case "automation-engineer":
      return {
        nextEffect: {
          kind: "automation-engineer",
          request: {
            ...pending.request,
            note: mergeBoundedNote(pending.request.note, spec.note, maxLength),
          },
        },
        userLabel: spec.label,
        coachIntro: spec.coachIntro,
      };
    case "life-counselor":
      return {
        nextEffect: {
          kind: "life-counselor",
          request: {
            ...pending.request,
            ...(spec.id === "lc-one-step"
              ? { goal: "tiny_step" as const }
              : {}),
            note: mergeBoundedNote(pending.request.note, spec.note, maxLength),
          },
        },
        userLabel: spec.label,
        coachIntro: spec.coachIntro,
      };
  }
}

export function getActivePendingEffect(
  state: ChatState,
): ShiftGenerateEffect | null {
  const latest = getLatestDeliverable(state.messages);
  if (latest) {
    const d = latest.deliverable;
    if (d.isSample) {
      return null;
    }
    if (
      (d.roleId === "running-coach" || d.roleId === "automation-engineer") &&
      d.restoredFromHistory
    ) {
      return null;
    }
    switch (d.roleId) {
      case "running-coach":
        return { kind: "running-coach", request: d.request };
      case "whyly-tutor":
        return { kind: "whyly-tutor", request: d.request };
      case "automation-engineer":
        return { kind: "automation-engineer", request: d.request };
      case "life-counselor":
        return { kind: "life-counselor", request: d.request };
    }
  }
  return state.pendingEffect;
}

export function getQuickReplies(
  state: ChatState,
  roles: readonly ShiftRole[],
  copyStatus: CopyStatus,
): readonly QuickReplyOption[] {
  switch (state.step) {
    case "select_role":
      return roles.map((role) => ({
        kind: "select_role",
        label: role.title,
        roleId: role.id,
        badge: role.status === "available" ? "出勤可能" : "準備中",
        tone: role.status === "available" ? "primary" : "secondary",
      }));
    case "coming_soon": {
      const availableRole = roles.find((role) => role.status === "available");
      return [
        ...(availableRole
          ? [
              {
                kind: "select_role" as const,
                label: `${availableRole.title}を試す`,
                roleId: availableRole.id,
                badge: "出勤可能",
                tone: "primary" as const,
              },
            ]
          : []),
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    }
    case "ask_category":
      return [
        ...RUNNING_CATEGORY_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_category",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    case "ask_distance":
      return RUNNING_DISTANCE_CHOICES.map((choice) => ({
        kind: "set_distance",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_level":
      return [
        ...buildLevelPresets(
          state.runningDraft.runnerCategory,
          state.runningDraft.targetDistance,
        ).map(
          (choice): QuickReplyOption => ({
            kind: "set_level",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "ask_season_best":
      return [
        {
          kind: "set_season_best",
          label: SEASON_BEST_SKIP_CHOICE.label,
          value: SEASON_BEST_SKIP_CHOICE.value,
        },
        ...LEVEL_PRESET_MAP[state.runningDraft.runnerCategory][
          state.runningDraft.targetDistance
        ].map(
          (text): QuickReplyOption => ({
            kind: "set_season_best",
            label: text,
            value: text,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "ask_weekly_mileage":
      return RUNNING_WEEKLY_MILEAGE_CHOICES.map((choice) => ({
        kind: "set_weekly_mileage",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_race_timeline":
      return RUNNING_RACE_TIMELINE_CHOICES.map((choice) => ({
        kind: "set_race_timeline",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_sessions":
      return RUNNING_SESSION_CHOICES.map((choice) => ({
        kind: "set_sessions",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_schedule":
      return RUNNING_SCHEDULE_CHOICES.map((choice) => ({
        kind: "set_schedule",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_quality_sessions":
      return RUNNING_QUALITY_SESSION_CHOICES.map((choice) => ({
        kind: "set_quality_sessions",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_quality_mix":
      return RUNNING_QUALITY_MIX_CHOICES.map((choice) => ({
        kind: "set_quality_mix",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_fatigue":
      return RUNNING_FATIGUE_CHOICES.map((choice) => ({
        kind: "set_fatigue",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_discomfort":
      return RUNNING_DISCOMFORT_CHOICES.map((choice) => ({
        kind: "set_discomfort",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_training_env":
      return RUNNING_TRAINING_ENV_CHOICES.map((choice) => ({
        kind: "set_training_env",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_focus_challenge":
      return RUNNING_FOCUS_CHALLENGE_CHOICES.map((choice) => ({
        kind: "set_focus_challenge",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_note":
      return [
        ...RUNNING_NOTE_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_note",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "ask_tutor_grade":
      return [];
    case "ask_tutor_subject":
      return [
        ...TUTOR_SUBJECT_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_tutor_subject",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    case "ask_tutor_topic":
      return [
        ...buildTutorTopicPresets(
          state.tutorDraft.grade,
          state.tutorDraft.subject,
        ).map(
          (choice): QuickReplyOption => ({
            kind: "set_tutor_topic",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "ask_tutor_stuck":
      return TUTOR_STUCK_CHOICES.map((choice) => ({
        kind: "set_tutor_stuck",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_tutor_style":
      return TUTOR_STYLE_CHOICES.map((choice) => ({
        kind: "set_tutor_style",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_tutor_urgency":
      return TUTOR_URGENCY_CHOICES.map((choice) => ({
        kind: "set_tutor_urgency",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_tutor_level":
      return TUTOR_LEVEL_CHOICES.map((choice) => ({
        kind: "set_tutor_level",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_tutor_note":
      return [
        ...TUTOR_NOTE_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_tutor_note",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "ask_auto_domain":
      return [
        ...AUTO_DOMAIN_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_auto_domain",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    case "ask_auto_scale":
      return AUTO_SCALE_CHOICES.map((choice) => ({
        kind: "set_auto_scale",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_auto_tool":
      return AUTO_TOOL_CHOICES.map((choice) => ({
        kind: "set_auto_tool",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_auto_pain": {
      const cat = findAutomationCategoryById(state.selectedCategoryId);
      const presets = cat
        ? cat.painPresets
        : buildAutomationPainPresets(state.automationDraft.domain);
      return [
        ...presets.map(
          (choice): QuickReplyOption => ({
            kind: "set_auto_pain",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    }
    case "ask_auto_comfort":
      return AUTO_COMFORT_CHOICES.map((choice) => ({
        kind: "set_auto_comfort",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_auto_budget":
      return AUTO_BUDGET_CHOICES.map((choice) => ({
        kind: "set_auto_budget",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_auto_frequency":
      return AUTO_FREQUENCY_CHOICES.map((choice) => ({
        kind: "set_auto_frequency",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_auto_risk":
      return AUTO_RISK_CHOICES.map((choice) => ({
        kind: "set_auto_risk",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_auto_note":
      return [
        ...AUTO_NOTE_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_auto_note",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "ask_life_topic":
      return [
        ...LIFE_TOPIC_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_life_topic",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    case "ask_life_load":
      return LIFE_LOAD_CHOICES.map((choice) => ({
        kind: "set_life_load",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_life_energy":
      return LIFE_ENERGY_CHOICES.map((choice) => ({
        kind: "set_life_energy",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_life_worry":
      return [
        ...buildLifeWorryPresets(state.lifeDraft.topic).map(
          (choice): QuickReplyOption => ({
            kind: "set_life_worry",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "ask_life_goal":
      return LIFE_GOAL_CHOICES.map((choice) => ({
        kind: "set_life_goal",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_life_tone":
      return getLifeToneChoices(state.lifeDraft).map((choice) => ({
        kind: "set_life_tone",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_life_note": {
      const highDistress = isHighDistressContext(state.lifeDraft);
      const noteChoices = highDistress
        ? LIFE_NOTE_CHOICES.filter(
            (choice) => choice.value !== "少し前向きに考え始めている",
          )
        : LIFE_NOTE_CHOICES;
      return [
        ...noteChoices.map(
          (choice): QuickReplyOption => ({
            kind: "set_life_note",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    }
    case "generating":
      return [];
    case "error":
      return [
        ...(state.pendingEffect !== null
          ? [{ kind: "retry" as const, label: "もう一度試す" }]
          : []),
        { kind: "restart_role", label: "条件をやり直す" },
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    case "delivered": {
      const latest = getLatestDeliverable(state.messages);
      const isSample = latest?.deliverable.isSample === true;
      const pending = getActivePendingEffect(state);
      const adjustment = pending
        ? buildAdjustmentForDeliverable(pending)
        : null;
      const followUps = pending ? getFollowUpOptions(pending) : [];
      return [
        {
          kind: "copy_deliverable",
          label: getCopyLabel(state.selectedRoleId, copyStatus),
        },
        ...(adjustment
          ? [
              {
                kind: "adjust_deliverable" as const,
                label: adjustment.userLabel,
              },
            ]
          : []),
        ...followUps.map(
          (spec): QuickReplyOption => ({
            kind: "followup_deliverable",
            followupId: spec.id,
            label: spec.label,
          }),
        ),
        {
          kind: "restart_role",
          label: isSample
            ? "この役割で自分用に相談する"
            : getRestartLabel(state.selectedRoleId),
        },
        ...(isSample
          ? roles
              .filter(
                (role) =>
                  role.status === "available" &&
                  role.id !== state.selectedRoleId,
              )
              .map(
                (role): QuickReplyOption => ({
                  kind: "preview_sample",
                  roleId: role.id,
                  label: `${role.title.replace("のたっちゃん", "")}のサンプルを見る`,
                }),
              )
          : []),
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    }
    default: {
      const exhaustiveCheck: never = state.step;
      return exhaustiveCheck;
    }
  }
}

export function validateCustomChatInput(
  step: ChatStep,
  rawText: string,
): CustomInputValidation {
  const config = getCustomInputConfig(step);
  if (!config) {
    return {
      ok: false,
      error: "この質問は下の選択肢からお選びください。",
    };
  }

  const trimmed = rawText.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: config.emptyError };
  }
  if (trimmed.length > config.maxLength) {
    return { ok: false, error: config.maxLengthError };
  }
  return { ok: true, value: trimmed };
}

export function openCustomInput(state: ChatState): ChatState {
  if (getCustomInputConfig(state.step) === null) {
    return state;
  }
  return { ...state, isCustomInputOpen: true };
}

export function closeCustomInput(state: ChatState): ChatState {
  if (!state.isCustomInputOpen) {
    return state;
  }
  return { ...state, isCustomInputOpen: false };
}

export function jumpToIntakeStep(
  state: ChatState,
  targetStep: ChatStep,
): ChatState {
  const group = getStepGroupForDepth(
    state.step,
    state.intakeDepth,
    state.selectedCategoryId,
  );
  if (!group) {
    return state;
  }
  const currentIndex = group.indexOf(state.step);
  const targetIndex = group.indexOf(targetStep);
  if (
    currentIndex === -1 ||
    targetIndex === -1 ||
    targetIndex >= currentIndex
  ) {
    return state;
  }
  let next = state;
  const stepsBack = currentIndex - targetIndex;
  for (let i = 0; i < stepsBack; i += 1) {
    const stepped = goBackOneStep(next);
    if (stepped === next) {
      return state;
    }
    next = stepped;
  }
  return next;
}

export function goBackOneStep(state: ChatState): ChatState {
  const previousStep = getPreviousIntakeStep(
    state.step,
    state.intakeDepth,
    state.selectedCategoryId,
  );
  if (previousStep === null) {
    return state;
  }

  let lastUserIndex = -1;
  for (let i = state.messages.length - 1; i >= 0; i -= 1) {
    if (state.messages[i]?.sender === "user") {
      lastUserIndex = i;
      break;
    }
  }

  if (lastUserIndex < 1) {
    return state;
  }

  return {
    ...state,
    step: previousStep,
    messages: state.messages.slice(0, lastUserIndex),
    isCustomInputOpen: false,
  };
}

function advanceTextStep(
  state: ChatState,
  userLabel: string,
  coachText: string,
  nextStep: ChatStep,
  patch: Partial<
    Pick<
      ChatState,
      "runningDraft" | "tutorDraft" | "automationDraft" | "lifeDraft"
    >
  >,
): QuickReplyTransition {
  const appended = appendMessages(state, [
    { sender: "user", kind: "text", text: userLabel },
    { sender: "coach", kind: "text", text: coachText },
  ]);
  return {
    state: {
      ...state,
      ...patch,
      step: nextStep,
      messages: appended.messages,
      nextMessageSeq: appended.nextSeq,
      isCustomInputOpen: false,
    },
    effect: { kind: "none" },
  };
}

function beginGenerate(
  state: ChatState,
  userLabel: string,
  payload: ShiftGenerateEffect,
  introText: string | null,
): QuickReplyTransition {
  const appended = appendMessages(state, [
    { sender: "user", kind: "text", text: userLabel },
  ]);
  const draftPatch =
    payload.kind === "running-coach"
      ? { runningDraft: payload.request }
      : payload.kind === "whyly-tutor"
        ? { tutorDraft: payload.request }
        : payload.kind === "automation-engineer"
          ? { automationDraft: payload.request }
          : { lifeDraft: payload.request };

  return {
    state: {
      ...state,
      ...draftPatch,
      step: "generating",
      messages: appended.messages,
      nextMessageSeq: appended.nextSeq,
      pendingEffect: payload,
      pendingIntroText: introText,
      lastError: [],
      isCustomInputOpen: false,
    },
    effect: { kind: "generate", payload },
  };
}

function startRoleState(
  state: ChatState,
  roleId: ShiftRoleId,
  userLabel: string,
): QuickReplyTransition {
  const entry = getRoleEntry(roleId);
  const appended = appendMessages(state, [
    { sender: "user", kind: "text", text: userLabel },
    { sender: "coach", kind: "text", text: entry.greeting },
  ]);
  const draftReset =
    roleId === "running-coach"
      ? { runningDraft: DEFAULT_RUNNING_COACH_REQUEST }
      : roleId === "whyly-tutor"
        ? { tutorDraft: DEFAULT_WHYLY_TUTOR_REQUEST }
        : roleId === "automation-engineer"
          ? { automationDraft: DEFAULT_AUTOMATION_ENGINEER_REQUEST }
          : { lifeDraft: DEFAULT_LIFE_COUNSELOR_REQUEST };

  return {
    state: {
      ...state,
      ...draftReset,
      step: entry.step,
      selectedRoleId: roleId,
      messages: appended.messages,
      nextMessageSeq: appended.nextSeq,
      pendingEffect: null,
      pendingIntroText: null,
      lastError: [],
      isCustomInputOpen: false,
    },
    effect: { kind: "none" },
  };
}

const VALID_ROLE_SELECT_STEPS: ReadonlySet<ChatStep> = new Set([
  "select_role",
  "coming_soon",
  "delivered",
]);

const VALID_BACK_TO_ROLES_STEPS: ReadonlySet<ChatStep> = new Set([
  "coming_soon",
  "ask_category",
  "ask_tutor_subject",
  "ask_auto_domain",
  "ask_life_topic",
  "delivered",
  "error",
]);

export function applyQuickReply(
  state: ChatState,
  option: QuickReplyOption,
  roles: readonly ShiftRole[],
): QuickReplyTransition {
  if (state.step === "generating") {
    return { state, effect: { kind: "none" } };
  }

  switch (option.kind) {
    case "select_role": {
      if (!VALID_ROLE_SELECT_STEPS.has(state.step)) {
        return { state, effect: { kind: "none" } };
      }
      const role = roles.find((item) => item.id === option.roleId);
      if (!role) {
        return { state, effect: { kind: "none" } };
      }
      if (role.status === "coming_soon") {
        const appended = appendMessages(state, [
          { sender: "user", kind: "text", text: role.title },
          { sender: "coach", kind: "coming_soon", role },
        ]);
        return {
          state: {
            ...state,
            step: "coming_soon",
            selectedRoleId: role.id,
            messages: appended.messages,
            nextMessageSeq: appended.nextSeq,
            isCustomInputOpen: false,
          },
          effect: { kind: "none" },
        };
      }
      return startRoleState(state, role.id, role.title);
    }

    case "set_category":
      return state.step === "ask_category"
        ? advanceTextStep(
            state,
            option.label,
            "どの種目・距離に向けて練習してますか？",
            "ask_distance",
            {
              runningDraft: {
                ...state.runningDraft,
                runnerCategory: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_distance":
      return state.step === "ask_distance"
        ? advanceTextStep(
            state,
            option.label,
            "今の走力に近いものを選んでもらえますか？（わからなければおまかせでも大丈夫です）",
            "ask_level",
            {
              runningDraft: {
                ...state.runningDraft,
                targetDistance: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_level": {
      if (state.step !== "ask_level") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep =
        getNextStepInFlow("ask_level", state.intakeDepth) ?? "ask_season_best";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        {
          runningDraft: {
            ...state.runningDraft,
            currentLevel: option.value,
          },
        },
      );
    }

    case "set_season_best":
      return state.step === "ask_season_best"
        ? advanceTextStep(
            state,
            option.label,
            "毎週どのくらいの距離を走っていますか？",
            "ask_weekly_mileage",
            {
              runningDraft: {
                ...state.runningDraft,
                seasonBest: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_weekly_mileage":
      return state.step === "ask_weekly_mileage"
        ? advanceTextStep(
            state,
            option.label,
            "目標のレースや記録会まで、どれくらいありますか？（時期でメニューの組む強さが変わります）",
            "ask_race_timeline",
            {
              runningDraft: {
                ...state.runningDraft,
                weeklyMileage: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_race_timeline":
      return state.step === "ask_race_timeline"
        ? advanceTextStep(
            state,
            option.label,
            "なるほど、だいたいイメージできました。無理なく走れそうなのは週に何回くらいですかね？",
            "ask_sessions",
            {
              runningDraft: {
                ...state.runningDraft,
                raceTimeline: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_sessions": {
      if (state.step !== "ask_sessions") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep =
        getNextStepInFlow("ask_sessions", state.intakeDepth) ?? "ask_schedule";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        {
          runningDraft: {
            ...state.runningDraft,
            weeklySessions: option.value,
          },
        },
      );
    }

    case "set_schedule":
      return state.step === "ask_schedule"
        ? advanceTextStep(
            state,
            option.label,
            "そのうち、ポイント練習（しっかり刺激を入れる日）は週に何回くらいにしたいですか？",
            "ask_quality_sessions",
            {
              runningDraft: {
                ...state.runningDraft,
                preferredSchedule: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_quality_sessions":
      return state.step === "ask_quality_sessions"
        ? advanceTextStep(
            state,
            option.label,
            "ポイント練習の内訳イメージはどれに近いですか？（ピーキングファネルで速め＋遅めをバランスよく組めます）",
            "ask_quality_mix",
            {
              runningDraft: {
                ...state.runningDraft,
                qualitySessionsPerWeek: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_quality_mix":
      return state.step === "ask_quality_mix"
        ? advanceTextStep(
            state,
            option.label,
            "今の脚や体の疲れ具合はどうですか？",
            "ask_fatigue",
            {
              runningDraft: {
                ...state.runningDraft,
                qualityMix: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_fatigue": {
      if (state.step !== "ask_fatigue") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep =
        getNextStepInFlow("ask_fatigue", state.intakeDepth) ?? "ask_discomfort";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        {
          runningDraft: {
            ...state.runningDraft,
            fatigueLevel: option.value,
          },
        },
      );
    }

    case "set_discomfort":
      return state.step === "ask_discomfort"
        ? advanceTextStep(
            state,
            option.label,
            "普段の練習環境や1回の時間に近いものを選べますか？",
            "ask_training_env",
            {
              runningDraft: {
                ...state.runningDraft,
                discomfortArea: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_training_env":
      return state.step === "ask_training_env"
        ? advanceTextStep(
            state,
            option.label,
            "今いちばん伸ばしたい・解決したい課題はどれに近いですか？",
            "ask_focus_challenge",
            {
              runningDraft: {
                ...state.runningDraft,
                trainingEnv: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_focus_challenge":
      return state.step === "ask_focus_challenge"
        ? advanceTextStep(
            state,
            option.label,
            "最後に、特に伝えておきたいことはありますか？選んだらすぐ週間メニューを組み立てます。",
            "ask_note",
            {
              runningDraft: {
                ...state.runningDraft,
                focusChallenge: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_note":
      return state.step === "ask_note"
        ? beginGenerate(
            state,
            option.label,
            {
              kind: "running-coach",
              request: { ...state.runningDraft, note: option.value },
            },
            null,
          )
        : { state, effect: { kind: "none" } };

    case "set_tutor_grade":
      return { state, effect: { kind: "none" } };

    case "set_tutor_subject":
      return state.step === "ask_tutor_subject"
        ? advanceTextStep(
            state,
            option.label,
            "どの単元・テーマが気になってますか？（一覧になければ自由入力もできます）",
            "ask_tutor_topic",
            { tutorDraft: { ...state.tutorDraft, subject: option.value } },
          )
        : { state, effect: { kind: "none" } };

    case "set_tutor_topic":
      return state.step === "ask_tutor_topic"
        ? advanceTextStep(
            state,
            option.label,
            "一番しっくりこない・止まりやすいのはどのあたりですかね？",
            "ask_tutor_stuck",
            { tutorDraft: { ...state.tutorDraft, topic: option.value } },
          )
        : { state, effect: { kind: "none" } };

    case "set_tutor_stuck": {
      if (state.step !== "ask_tutor_stuck") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep =
        getNextStepInFlow("ask_tutor_stuck", state.intakeDepth) ??
        "ask_tutor_style";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        { tutorDraft: { ...state.tutorDraft, stuckPattern: option.value } },
      );
    }

    case "set_tutor_style":
      return state.step === "ask_tutor_style"
        ? advanceTextStep(
            state,
            option.label,
            "いつまでに理解したいですか？（時期に合わせて絞り込みます）",
            "ask_tutor_urgency",
            {
              tutorDraft: {
                ...state.tutorDraft,
                explanationStyle: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_tutor_urgency":
      return state.step === "ask_tutor_urgency"
        ? advanceTextStep(
            state,
            option.label,
            "今の理解度に近いのはどれですかね？",
            "ask_tutor_level",
            {
              tutorDraft: {
                ...state.tutorDraft,
                tutorUrgency: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_tutor_level":
      return state.step === "ask_tutor_level"
        ? advanceTextStep(
            state,
            option.label,
            "最後に、補足しておきたいことがあれば選んでみてください。選んだら解説をまとめます。",
            "ask_tutor_note",
            {
              tutorDraft: {
                ...state.tutorDraft,
                tutorLevel: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_tutor_note":
      return state.step === "ask_tutor_note"
        ? beginGenerate(
            state,
            option.label,
            {
              kind: "whyly-tutor",
              request: { ...state.tutorDraft, note: option.value },
            },
            null,
          )
        : { state, effect: { kind: "none" } };

    case "set_auto_domain": {
      if (state.step !== "ask_auto_domain") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep =
        getNextStepInFlow("ask_auto_domain", state.intakeDepth) ??
        "ask_auto_scale";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        {
          automationDraft: {
            ...state.automationDraft,
            domain: option.value,
          },
        },
      );
    }

    case "set_auto_scale":
      return state.step === "ask_auto_scale"
        ? advanceTextStep(
            state,
            option.label,
            "今は主にどんなやり方で回してますか？",
            "ask_auto_tool",
            {
              automationDraft: {
                ...state.automationDraft,
                teamScale: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_auto_tool": {
      if (state.step !== "ask_auto_tool") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep = state.selectedCategoryId
        ? (getNextStepInFlow(
            "ask_auto_tool",
            state.intakeDepth,
            state.selectedCategoryId,
          ) ?? "ask_auto_budget")
        : "ask_auto_pain";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        {
          automationDraft: {
            ...state.automationDraft,
            currentTool: option.value,
          },
        },
      );
    }

    case "set_auto_pain": {
      if (state.step !== "ask_auto_pain") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep =
        getNextStepInFlow(
          "ask_auto_pain",
          state.intakeDepth,
          state.selectedCategoryId,
        ) ?? "ask_auto_comfort";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        {
          automationDraft: {
            ...state.automationDraft,
            painPoint: option.value,
          },
        },
      );
    }

    case "set_auto_comfort":
      return state.step === "ask_auto_comfort"
        ? advanceTextStep(
            state,
            option.label,
            "コスト面の方針はどれが合いますか？",
            "ask_auto_budget",
            {
              automationDraft: {
                ...state.automationDraft,
                techComfort: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_auto_budget": {
      if (state.step !== "ask_auto_budget") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep =
        getNextStepInFlow(
          "ask_auto_budget",
          state.intakeDepth,
          state.selectedCategoryId,
        ) ?? "ask_auto_frequency";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        {
          automationDraft: {
            ...state.automationDraft,
            budgetPolicy: option.value,
          },
        },
      );
    }

    case "set_auto_frequency":
      return state.step === "ask_auto_frequency"
        ? advanceTextStep(
            state,
            option.label,
            "扱う情報には個人情報・お金・社外連絡などがありますか？",
            "ask_auto_risk",
            {
              automationDraft: {
                ...state.automationDraft,
                frequency: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_auto_risk":
      return state.step === "ask_auto_risk"
        ? advanceTextStep(
            state,
            option.label,
            "最後に、制約や気になっていることがあれば教えてください。すぐ設計メモを作ります。",
            "ask_auto_note",
            {
              automationDraft: {
                ...state.automationDraft,
                dataRisk: option.value,
              },
            },
          )
        : { state, effect: { kind: "none" } };

    case "set_auto_note":
      return state.step === "ask_auto_note"
        ? beginGenerate(
            state,
            option.label,
            {
              kind: "automation-engineer",
              request: { ...state.automationDraft, note: option.value },
            },
            null,
          )
        : { state, effect: { kind: "none" } };

    case "set_life_topic":
      return state.step === "ask_life_topic"
        ? advanceTextStep(
            state,
            option.label,
            "今の気持ちの重さとしては、どれが一番近いですかね？",
            "ask_life_load",
            { lifeDraft: { ...state.lifeDraft, topic: option.value } },
          )
        : { state, effect: { kind: "none" } };

    case "set_life_load": {
      if (state.step !== "ask_life_load") {
        return { state, effect: { kind: "none" } };
      }
      const nextLifeDraft = {
        ...state.lifeDraft,
        emotionalLoad: option.value,
      };
      const nextStep =
        getNextStepInFlow("ask_life_load", state.intakeDepth) ??
        "ask_life_energy";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, { ...state, lifeDraft: nextLifeDraft }),
        nextStep,
        { lifeDraft: nextLifeDraft },
      );
    }

    case "set_life_energy":
      return state.step === "ask_life_energy"
        ? advanceTextStep(
            state,
            option.label,
            option.value === "foundation_slipping" ||
              state.lifeDraft.emotionalLoad === "exhausted"
              ? "教えてくれてありがとうございます。まずは回復を最優先で整理しますね。今一番ひっかかっていることはどれですか？（無理に詳しく書かなくても大丈夫です）"
              : "今一番ひっかかっていることはどれに近いですか？（なければ自由入力でも大丈夫です）",
            "ask_life_worry",
            { lifeDraft: { ...state.lifeDraft, lifeEnergy: option.value } },
          )
        : { state, effect: { kind: "none" } };

    case "set_life_worry": {
      if (state.step !== "ask_life_worry") {
        return { state, effect: { kind: "none" } };
      }
      const nextStep =
        getNextStepInFlow("ask_life_worry", state.intakeDepth) ??
        "ask_life_goal";
      return advanceTextStep(
        state,
        option.label,
        getStepPromptText(nextStep, state),
        nextStep,
        { lifeDraft: { ...state.lifeDraft, currentWorry: option.value } },
      );
    }

    case "set_life_goal":
      return state.step === "ask_life_goal"
        ? advanceTextStep(
            state,
            option.label,
            "どんな返し方で話すと落ち着けそうですか？",
            "ask_life_tone",
            { lifeDraft: { ...state.lifeDraft, goal: option.value } },
          )
        : { state, effect: { kind: "none" } };

    case "set_life_tone":
      if (state.step !== "ask_life_tone") {
        return { state, effect: { kind: "none" } };
      }
      if (
        option.value === "encouraging_push" &&
        isHighDistressContext(state.lifeDraft)
      ) {
        return { state, effect: { kind: "none" } };
      }
      return advanceTextStep(
        state,
        option.label,
        "最後に、背景や補足があれば教えてください。選んだら整理ノートにまとめます。",
        "ask_life_note",
        { lifeDraft: { ...state.lifeDraft, tone: option.value } },
      );

    case "set_life_note":
      return state.step === "ask_life_note"
        ? beginGenerate(
            state,
            option.label,
            {
              kind: "life-counselor",
              request: { ...state.lifeDraft, note: option.value },
            },
            null,
          )
        : { state, effect: { kind: "none" } };

    case "open_custom_input":
      return { state: openCustomInput(state), effect: { kind: "none" } };

    case "retry":
      if (state.step !== "error" || state.pendingEffect === null) {
        return { state, effect: { kind: "none" } };
      }
      return {
        state: {
          ...state,
          step: "generating",
          lastError: [],
          isCustomInputOpen: false,
        },
        effect: { kind: "generate", payload: state.pendingEffect },
      };

    case "copy_deliverable":
      return state.step === "delivered"
        ? { state, effect: { kind: "copy_deliverable" } }
        : { state, effect: { kind: "none" } };

    case "adjust_deliverable": {
      if (state.step !== "delivered") {
        return { state, effect: { kind: "none" } };
      }
      const pending = getActivePendingEffect(state);
      const adjustment = pending
        ? buildAdjustmentForDeliverable(pending)
        : null;
      if (!adjustment) {
        return { state, effect: { kind: "none" } };
      }
      return beginGenerate(
        state,
        adjustment.userLabel,
        adjustment.nextEffect,
        adjustment.coachIntro,
      );
    }

    case "followup_deliverable": {
      if (state.step !== "delivered") {
        return { state, effect: { kind: "none" } };
      }
      const pending = getActivePendingEffect(state);
      const plan = pending
        ? buildFollowUpPlan(pending, option.followupId)
        : null;
      if (!plan) {
        return { state, effect: { kind: "none" } };
      }
      return beginGenerate(
        state,
        plan.userLabel,
        plan.nextEffect,
        plan.coachIntro,
      );
    }

    case "preview_sample":
      if (state.step !== "delivered" && state.step !== "select_role") {
        return { state, effect: { kind: "none" } };
      }
      return {
        state,
        effect: { kind: "preview_sample", roleId: option.roleId },
      };

    case "restart_role": {
      if (
        (state.step !== "delivered" && state.step !== "error") ||
        state.selectedRoleId === null
      ) {
        return { state, effect: { kind: "none" } };
      }
      const isSample =
        state.step === "delivered" &&
        getLatestDeliverable(state.messages)?.deliverable.isSample === true;
      return startRoleState(
        state,
        state.selectedRoleId,
        isSample
          ? "この役割で自分用に相談する"
          : getRestartLabel(state.selectedRoleId),
      );
    }

    case "back_to_roles": {
      if (!VALID_BACK_TO_ROLES_STEPS.has(state.step)) {
        return { state, effect: { kind: "none" } };
      }
      const appended = appendMessages(state, [
        { sender: "user", kind: "text", text: option.label },
        ...(roles.length === 0
          ? [
              {
                sender: "coach" as const,
                kind: "text" as const,
                text: EMPTY_ROLES_PROMPT_TEXT,
              },
            ]
          : []),
      ]);
      return {
        state: {
          ...state,
          step: "select_role",
          selectedRoleId: null,
          selectedCategoryId: null,
          messages: appended.messages,
          nextMessageSeq: appended.nextSeq,
          pendingEffect: null,
          pendingIntroText: null,
          lastError: [],
          isCustomInputOpen: false,
        },
        effect: { kind: "none" },
      };
    }

    default: {
      const exhaustiveCheck: never = option;
      return exhaustiveCheck;
    }
  }
}

export function submitCustomInput(
  state: ChatState,
  rawText: string,
): CustomInputSubmission {
  if (!state.isCustomInputOpen) {
    return {
      ok: false,
      error: "この質問は下の選択肢からお選びください。",
    };
  }

  const validation = validateCustomChatInput(state.step, rawText);
  if (!validation.ok) {
    return validation;
  }

  switch (state.step) {
    case "ask_level": {
      const nextStep =
        getNextStepInFlow("ask_level", state.intakeDepth) ?? "ask_season_best";
      return {
        ok: true,
        transition: advanceTextStep(
          state,
          validation.value,
          getStepPromptText(nextStep, state),
          nextStep,
          {
            runningDraft: {
              ...state.runningDraft,
              currentLevel: validation.value,
            },
          },
        ),
      };
    }
    case "ask_season_best":
      return {
        ok: true,
        transition: advanceTextStep(
          state,
          validation.value,
          "毎週どのくらいの距離を走っていますか？",
          "ask_weekly_mileage",
          {
            runningDraft: {
              ...state.runningDraft,
              seasonBest: validation.value,
            },
          },
        ),
      };
    case "ask_note":
      return {
        ok: true,
        transition: beginGenerate(
          state,
          validation.value,
          {
            kind: "running-coach",
            request: { ...state.runningDraft, note: validation.value },
          },
          null,
        ),
      };
    case "ask_tutor_topic":
      return {
        ok: true,
        transition: advanceTextStep(
          state,
          validation.value,
          "一番しっくりこない・止まりやすいのはどのあたりですかね？",
          "ask_tutor_stuck",
          { tutorDraft: { ...state.tutorDraft, topic: validation.value } },
        ),
      };
    case "ask_tutor_note":
      return {
        ok: true,
        transition: beginGenerate(
          state,
          validation.value,
          {
            kind: "whyly-tutor",
            request: { ...state.tutorDraft, note: validation.value },
          },
          null,
        ),
      };
    case "ask_auto_pain": {
      const nextStep =
        getNextStepInFlow(
          "ask_auto_pain",
          state.intakeDepth,
          state.selectedCategoryId,
        ) ?? "ask_auto_comfort";
      return {
        ok: true,
        transition: advanceTextStep(
          state,
          validation.value,
          getStepPromptText(nextStep, state),
          nextStep,
          {
            automationDraft: {
              ...state.automationDraft,
              painPoint: validation.value,
            },
          },
        ),
      };
    }
    case "ask_auto_note":
      return {
        ok: true,
        transition: beginGenerate(
          state,
          validation.value,
          {
            kind: "automation-engineer",
            request: { ...state.automationDraft, note: validation.value },
          },
          null,
        ),
      };
    case "ask_life_worry": {
      const nextStep =
        getNextStepInFlow("ask_life_worry", state.intakeDepth) ??
        "ask_life_goal";
      return {
        ok: true,
        transition: advanceTextStep(
          state,
          validation.value,
          getStepPromptText(nextStep, state),
          nextStep,
          {
            lifeDraft: { ...state.lifeDraft, currentWorry: validation.value },
          },
        ),
      };
    }
    case "ask_life_note":
      return {
        ok: true,
        transition: beginGenerate(
          state,
          validation.value,
          {
            kind: "life-counselor",
            request: { ...state.lifeDraft, note: validation.value },
          },
          null,
        ),
      };
    default:
      return { ok: false, error: "この質問は下の選択肢からお選びください。" };
  }
}

export function completeGeneration(
  state: ChatState,
  deliverable: ChatDeliverable,
): ChatState {
  if (
    state.step !== "generating" ||
    state.pendingEffect?.kind !== deliverable.roleId
  ) {
    return state;
  }

  const draftMessages: DraftMessage[] = [
    ...(state.pendingIntroText
      ? [
          {
            sender: "coach" as const,
            kind: "text" as const,
            text: state.pendingIntroText,
          },
        ]
      : []),
    {
      sender: "coach" as const,
      kind: "deliverable" as const,
      deliverable,
    },
  ];
  const appended = appendMessages(state, draftMessages);

  return {
    ...state,
    step: "delivered",
    messages: appended.messages,
    nextMessageSeq: appended.nextSeq,
    pendingIntroText: null,
    lastError: [],
    isCustomInputOpen: false,
  };
}

export function failGeneration(
  state: ChatState,
  errorMessages: readonly string[],
): ChatState {
  if (state.step !== "generating") {
    return state;
  }

  const normalized =
    errorMessages.length > 0
      ? Array.from(new Set(errorMessages))
      : ["作成に失敗しました。少し時間をおいてお試しください。"];
  const appended = appendMessages(state, [
    { sender: "coach", kind: "error", messages: normalized },
  ]);

  return {
    ...state,
    step: "error",
    messages: appended.messages,
    nextMessageSeq: appended.nextSeq,
    lastError: normalized,
    isCustomInputOpen: false,
  };
}

export function showSampleDeliverable(
  state: ChatState,
  deliverable: ChatDeliverable,
): ChatState {
  const last = state.messages.at(-1);
  const prev = state.messages.at(-2);
  const isReplacingSample =
    last?.kind === "deliverable" &&
    last.deliverable.isSample === true &&
    prev?.sender === "coach" &&
    prev.kind === "text";
  const baseState: ChatState = isReplacingSample
    ? { ...state, messages: state.messages.slice(0, -2) }
    : state;

  const appended = appendMessages(baseState, [
    {
      sender: "coach",
      kind: "text",
      text: "たとえばこんな感じの回答が届きます（サンプル表示・AI作成回数は使いません）。",
    },
    {
      sender: "coach",
      kind: "deliverable",
      deliverable: { ...deliverable, isSample: true },
    },
  ]);

  return {
    ...baseState,
    step: "delivered",
    selectedRoleId: deliverable.roleId,
    messages: appended.messages,
    nextMessageSeq: appended.nextSeq,
    pendingEffect: null,
    pendingIntroText: null,
    lastError: [],
    isCustomInputOpen: false,
  };
}

export function restoreSavedDeliverable(
  state: ChatState,
  deliverable: ChatDeliverable,
): ChatState {
  const appended = appendMessages(state, [
    {
      sender: "coach",
      kind: "text",
      text: "保存していた履歴から、前回の回答をひらきました。",
    },
    {
      sender: "coach",
      kind: "deliverable",
      deliverable,
    },
  ]);

  return {
    ...state,
    step: "delivered",
    selectedRoleId: deliverable.roleId,
    messages: appended.messages,
    nextMessageSeq: appended.nextSeq,
    pendingEffect: null,
    pendingIntroText: null,
    lastError: [],
    isCustomInputOpen: false,
  };
}

const REDO_REASON_DIRECTIVES: Readonly<
  Record<
    FeedbackReason,
    {
      readonly note: string;
      readonly userLabel: string;
      readonly coachIntro: string;
    }
  >
> = {
  too_long: {
    note: "要点を絞って短く読みやすくまとめ直してください（1項目を簡潔に）。",
    userLabel: "「長い・読みづらい」を反映して作り直す",
    coachIntro:
      "わかりました。要点をぎゅっと絞って、短く読みやすく作り直しますね。",
  },
  off_target: {
    note: "選んだ条件・状況にもっと密着させた具体的な提案へ組み直してください。",
    userLabel: "「自分の状況に合わない」を反映して作り直す",
    coachIntro:
      "わかりました。今の条件にしっかり合わせて、より具体的に組み直しますね。",
  },
  too_hard: {
    note: "負荷や難易度を1段階下げて、無理なくすぐ始められるやさしい内容にしてください。",
    userLabel: "「少しむずかしい」を反映して作り直す",
    coachIntro:
      "わかりました。1段階やさしくして、無理なく取りかかりやすい内容にしますね。",
  },
  tone_mismatch: {
    note: "よりやわらかくフラットで押し付け感のない自然なトーンに言い換えてください。",
    userLabel: "「口調が合わなかった」を反映して作り直す",
    coachIntro:
      "わかりました。もう少しやわらかくフラットなトーンで言い換えてまとめ直しますね。",
  },
  missing_option: {
    note: "別の進め方や代替案も1〜2個あわせて添えて、選びやすくしてください。",
    userLabel: "「ほしい選択肢がなかった」を反映して作り直す",
    coachIntro:
      "わかりました。別の選択肢や代替案も1〜2個添えて、選びやすく組み直しますね。",
  },
};

export function buildRedoWithReasonTransition(
  state: ChatState,
  deliverable: ChatDeliverable,
  reason: FeedbackReason,
): QuickReplyTransition | null {
  if (state.step === "generating" || deliverable.isSample) {
    return null;
  }
  if (
    (deliverable.roleId === "running-coach" ||
      deliverable.roleId === "automation-engineer") &&
    deliverable.restoredFromHistory
  ) {
    return null;
  }

  const directive = REDO_REASON_DIRECTIVES[reason];
  switch (deliverable.roleId) {
    case "running-coach": {
      const req = deliverable.request;
      const nextRequest: RunningCoachRequest = {
        ...req,
        ...(reason === "too_hard" ? { fatigueLevel: "high" as const } : {}),
        note: mergeBoundedNote(req.note, directive.note, MAX_NOTE_LENGTH),
      };
      return beginGenerate(
        state,
        directive.userLabel,
        { kind: "running-coach", request: nextRequest },
        directive.coachIntro,
      );
    }
    case "whyly-tutor": {
      const req = deliverable.request;
      const nextRequest: WhylyTutorRequest = {
        ...req,
        ...(reason === "too_hard"
          ? { explanationStyle: "gentle_analogy" as const }
          : {}),
        note: mergeBoundedNote(req.note, directive.note, MAX_TUTOR_NOTE_LENGTH),
      };
      return beginGenerate(
        state,
        directive.userLabel,
        { kind: "whyly-tutor", request: nextRequest },
        directive.coachIntro,
      );
    }
    case "automation-engineer": {
      const req = deliverable.request;
      const nextRequest: AutomationEngineerRequest = {
        ...req,
        ...(reason === "too_hard" ? { techComfort: "no_code" as const } : {}),
        note: mergeBoundedNote(
          req.note,
          directive.note,
          MAX_AUTOMATION_NOTE_LENGTH,
        ),
      };
      return beginGenerate(
        state,
        directive.userLabel,
        { kind: "automation-engineer", request: nextRequest },
        directive.coachIntro,
      );
    }
    case "life-counselor": {
      const req = deliverable.request;
      const nextRequest: LifeCounselorRequest = {
        ...req,
        ...(reason === "too_hard" ? { goal: "tiny_step" as const } : {}),
        ...(reason === "tone_mismatch"
          ? { tone: "gentle_empathy" as const }
          : {}),
        note: mergeBoundedNote(req.note, directive.note, MAX_LIFE_NOTE_LENGTH),
      };
      return beginGenerate(
        state,
        directive.userLabel,
        { kind: "life-counselor", request: nextRequest },
        directive.coachIntro,
      );
    }
  }
}
