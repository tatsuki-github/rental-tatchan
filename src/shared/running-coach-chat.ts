import {
  DEFAULT_RUNNING_COACH_REQUEST,
  type FatigueLevel,
  MAX_CURRENT_LEVEL_LENGTH,
  MAX_NOTE_LENGTH,
  MIN_WEEKLY_SESSIONS,
  type RunnerCategory,
  type RunningCoachRequest,
  type RunningCoachResponse,
  type TargetDistance,
} from "./running-coach.ts";
import type { ShiftRole, ShiftRoleId } from "./shifts.ts";

export type ChatStep =
  | "select_role"
  | "coming_soon"
  | "ask_category"
  | "ask_distance"
  | "ask_level"
  | "ask_sessions"
  | "ask_fatigue"
  | "ask_note"
  | "generating"
  | "delivered"
  | "error";

export type CopyStatus = "idle" | "copied" | "failed";

export interface SelectChoice<T> {
  readonly value: T;
  readonly label: string;
}

export interface IntakeProgress {
  readonly current: number;
  readonly total: number;
}

export interface PlanChatMessage {
  readonly id: string;
  readonly sender: "coach";
  readonly kind: "plan";
  readonly request: RunningCoachRequest;
  readonly response: RunningCoachResponse;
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
  | PlanChatMessage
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
      readonly kind: "set_sessions";
      readonly label: string;
      readonly value: number;
    }
  | {
      readonly kind: "set_fatigue";
      readonly label: string;
      readonly value: FatigueLevel;
    }
  | {
      readonly kind: "set_note";
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: "open_custom_input";
      readonly label: string;
    }
  | {
      readonly kind: "retry";
      readonly label: string;
    }
  | {
      readonly kind: "copy_plan";
      readonly label: string;
    }
  | {
      readonly kind: "make_lighter";
      readonly label: string;
    }
  | {
      readonly kind: "restart_coach";
      readonly label: string;
    }
  | {
      readonly kind: "back_to_roles";
      readonly label: string;
    };

export interface ChatState {
  readonly step: ChatStep;
  readonly selectedRoleId: ShiftRoleId | null;
  readonly draft: RunningCoachRequest;
  readonly messages: readonly ChatMessage[];
  readonly pendingRequest: RunningCoachRequest | null;
  readonly pendingIntroText: string | null;
  readonly lastError: readonly string[];
  readonly isCustomInputOpen: boolean;
  readonly nextMessageSeq: number;
}

export type ChatEffect =
  | { readonly kind: "none" }
  | { readonly kind: "generate"; readonly request: RunningCoachRequest }
  | { readonly kind: "copy_plan" };

export interface QuickReplyTransition {
  readonly state: ChatState;
  readonly effect: ChatEffect;
}

export interface LighterAdjustment {
  readonly nextRequest: RunningCoachRequest;
  readonly userLabel: string;
  readonly coachIntro: string;
}

export type CustomInputValidation =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly error: string };

export type CustomInputSubmission =
  | { readonly ok: true; readonly transition: QuickReplyTransition }
  | { readonly ok: false; readonly error: string };

export const CATEGORY_CHOICES: readonly SelectChoice<RunnerCategory>[] = [
  { value: "middle_school", label: "中学生" },
  { value: "high_school", label: "高校生" },
  { value: "citizen", label: "市民ランナー" },
];

export const DISTANCE_CHOICES: readonly SelectChoice<TargetDistance>[] = [
  { value: "1500m", label: "1500m" },
  { value: "3000m", label: "3000m" },
  { value: "5000m", label: "5000m" },
  { value: "10km", label: "10km" },
  { value: "half", label: "ハーフ" },
  { value: "full", label: "フル" },
];

export const SESSION_CHOICES: readonly SelectChoice<number>[] = [
  { value: 2, label: "週2回" },
  { value: 3, label: "週3回" },
  { value: 4, label: "週4回" },
  { value: 5, label: "週5回" },
  { value: 6, label: "週6回" },
];

export const FATIGUE_CHOICES: readonly SelectChoice<FatigueLevel>[] = [
  { value: "low", label: "余裕あり" },
  { value: "moderate", label: "ふつう" },
  { value: "high", label: "疲れ気味" },
];

export const NOTE_CHOICES: readonly SelectChoice<string>[] = [
  { value: "", label: "特になし（おまかせ）" },
  {
    value: "2週間以内に記録会・レースがある",
    label: "2週間以内に記録会・レースがある",
  },
  { value: "最近、脚に少し張りがある", label: "最近、脚に少し張りがある" },
  { value: "まずは楽しく継続したい", label: "まずは楽しく継続したい" },
];

const INTAKE_STEPS: readonly ChatStep[] = [
  "ask_category",
  "ask_distance",
  "ask_level",
  "ask_sessions",
  "ask_fatigue",
  "ask_note",
];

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

function appendMessages(
  state: ChatState,
  draftMessages: readonly (
    | {
        readonly sender: "coach";
        readonly kind: "text";
        readonly text: string;
      }
    | {
        readonly sender: "coach";
        readonly kind: "coming_soon";
        readonly role: ShiftRole;
      }
    | {
        readonly sender: "coach";
        readonly kind: "plan";
        readonly request: RunningCoachRequest;
        readonly response: RunningCoachResponse;
      }
    | {
        readonly sender: "coach";
        readonly kind: "error";
        readonly messages: readonly string[];
      }
    | {
        readonly sender: "user";
        readonly kind: "text";
        readonly text: string;
      }
  )[],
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

function getRolePromptText(roles: readonly ShiftRole[]): string {
  if (roles.length === 0) {
    return "やあ、たっちゃんです。ただいま出勤できるシフトがないみたい。また少し時間をおいて覗いてね。";
  }
  return "やあ、たっちゃんです。今日はどの枠で雇ってみる？下のボタンから選ぶだけで始められるよ。";
}

function getPreviousIntakeStep(step: ChatStep): ChatStep | null {
  switch (step) {
    case "ask_distance":
      return "ask_category";
    case "ask_level":
      return "ask_distance";
    case "ask_sessions":
      return "ask_level";
    case "ask_fatigue":
      return "ask_sessions";
    case "ask_note":
      return "ask_fatigue";
    case "select_role":
    case "coming_soon":
    case "ask_category":
    case "generating":
    case "delivered":
    case "error":
      return null;
    default: {
      const exhaustiveCheck: never = step;
      return exhaustiveCheck;
    }
  }
}

export function createInitialChatState(roles: readonly ShiftRole[]): ChatState {
  return {
    step: "select_role",
    selectedRoleId: null,
    draft: DEFAULT_RUNNING_COACH_REQUEST,
    messages: [
      {
        id: makeMessageId(1),
        sender: "coach",
        kind: "text",
        text: getRolePromptText(roles),
      },
    ],
    pendingRequest: null,
    pendingIntroText: null,
    lastError: [],
    isCustomInputOpen: false,
    nextMessageSeq: 2,
  };
}

export function buildLevelPresets(
  category: RunnerCategory,
  distance: TargetDistance,
): readonly SelectChoice<string>[] {
  const presets = LEVEL_PRESET_MAP[category][distance];
  return [
    ...presets.map((text) => ({ value: text, label: text })),
    FALLBACK_UNKNOWN_LEVEL,
  ];
}

export function getIntakeProgress(step: ChatStep): IntakeProgress | null {
  const index = INTAKE_STEPS.indexOf(step);
  if (index === -1) {
    return null;
  }
  return {
    current: index + 1,
    total: INTAKE_STEPS.length,
  };
}

export function canGoBackOneStep(step: ChatStep): boolean {
  return getPreviousIntakeStep(step) !== null;
}

export function getLatestDeliveredPlan(
  messages: readonly ChatMessage[],
): PlanChatMessage | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message?.kind === "plan") {
      return message;
    }
  }
  return null;
}

export function buildLighterRequest(
  request: RunningCoachRequest,
): LighterAdjustment | null {
  if (request.fatigueLevel === "low") {
    return {
      nextRequest: { ...request, fatigueLevel: "moderate" },
      userLabel: "もう少し軽めにする",
      coachIntro: "了解！疲労度を「ふつう」に合わせて少し軽めに組み直したよ。",
    };
  }

  if (request.fatigueLevel === "moderate") {
    return {
      nextRequest: { ...request, fatigueLevel: "high" },
      userLabel: "もう少し軽めにする",
      coachIntro:
        "了解！疲労度を「疲れ気味」として、回復優先のメニューに組み直したよ。",
    };
  }

  if (request.weeklySessions > MIN_WEEKLY_SESSIONS) {
    const nextSessions = request.weeklySessions - 1;
    return {
      nextRequest: { ...request, weeklySessions: nextSessions },
      userLabel: "もう少し軽めにする",
      coachIntro: `了解！練習回数を週${nextSessions}回に減らして、さらに余裕を持たせて組み直したよ。`,
    };
  }

  return null;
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
      const options: QuickReplyOption[] = [];
      if (availableRole) {
        options.push({
          kind: "select_role",
          label: `${availableRole.title}を試す`,
          roleId: availableRole.id,
          badge: "出勤可能",
          tone: "primary",
        });
      }
      options.push({
        kind: "back_to_roles",
        label: "別のたっちゃんを選ぶ",
      });
      return options;
    }
    case "ask_category":
      return [
        ...CATEGORY_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_category",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    case "ask_distance":
      return DISTANCE_CHOICES.map((choice) => ({
        kind: "set_distance",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_level":
      return [
        ...buildLevelPresets(
          state.draft.runnerCategory,
          state.draft.targetDistance,
        ).map(
          (choice): QuickReplyOption => ({
            kind: "set_level",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "ask_sessions":
      return SESSION_CHOICES.map((choice) => ({
        kind: "set_sessions",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_fatigue":
      return FATIGUE_CHOICES.map((choice) => ({
        kind: "set_fatigue",
        label: choice.label,
        value: choice.value,
      }));
    case "ask_note":
      return [
        ...NOTE_CHOICES.map(
          (choice): QuickReplyOption => ({
            kind: "set_note",
            label: choice.label,
            value: choice.value,
          }),
        ),
        { kind: "open_custom_input", label: "自分で入力する" },
      ];
    case "generating":
      return [];
    case "error":
      return [
        ...(state.pendingRequest !== null
          ? [{ kind: "retry", label: "もう一度試す" } as const]
          : []),
        { kind: "restart_coach", label: "条件をやり直す" },
        { kind: "back_to_roles", label: "別のたっちゃんを選ぶ" },
      ];
    case "delivered": {
      const latestPlan = getLatestDeliveredPlan(state.messages);
      const baseRequest =
        latestPlan?.request ?? state.pendingRequest ?? state.draft;
      const canLighten = buildLighterRequest(baseRequest) !== null;

      return [
        {
          kind: "copy_plan",
          label:
            copyStatus === "copied" ? "コピーしました" : "メニューをコピー",
        },
        ...(canLighten
          ? [{ kind: "make_lighter", label: "もう少し軽めにする" } as const]
          : []),
        { kind: "restart_coach", label: "条件を変えてやり直す" },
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
  const trimmed = rawText.trim();

  if (step === "ask_level") {
    if (trimmed.length === 0) {
      return {
        ok: false,
        error:
          "現在の走力（タイムや普段のペース）を入力するか、選択肢から選んでください。",
      };
    }
    if (trimmed.length > MAX_CURRENT_LEVEL_LENGTH) {
      return {
        ok: false,
        error: `現在の走力は${MAX_CURRENT_LEVEL_LENGTH}文字以内で入力してください。`,
      };
    }
    return { ok: true, value: trimmed };
  }

  if (step === "ask_note") {
    if (trimmed.length === 0) {
      return {
        ok: false,
        error:
          "相談内容を入力するか、選択肢から「特になし（おまかせ）」を選んでください。",
      };
    }
    if (trimmed.length > MAX_NOTE_LENGTH) {
      return {
        ok: false,
        error: `ひとこと相談は${MAX_NOTE_LENGTH}文字以内で入力してください。`,
      };
    }
    return { ok: true, value: trimmed };
  }

  return {
    ok: false,
    error: "この質問は下の選択肢からお選びください。",
  };
}

export function openCustomInput(state: ChatState): ChatState {
  if (state.step !== "ask_level" && state.step !== "ask_note") {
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

export function goBackOneStep(state: ChatState): ChatState {
  const previousStep = getPreviousIntakeStep(state.step);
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

function transitionToSessions(
  state: ChatState,
  label: string,
  levelValue: string,
): QuickReplyTransition {
  const appended = appendMessages(state, [
    { sender: "user", kind: "text", text: label },
    {
      sender: "coach",
      kind: "text",
      text: "なるほど、イメージできたよ！無理なく走れそうなのは、週に何回くらい？",
    },
  ]);

  return {
    state: {
      ...state,
      step: "ask_sessions",
      draft: { ...state.draft, currentLevel: levelValue },
      messages: appended.messages,
      nextMessageSeq: appended.nextSeq,
      isCustomInputOpen: false,
    },
    effect: { kind: "none" },
  };
}

function transitionToGenerating(
  state: ChatState,
  userLabel: string,
  request: RunningCoachRequest,
  introText: string | null,
): QuickReplyTransition {
  const appended = appendMessages(state, [
    { sender: "user", kind: "text", text: userLabel },
  ]);

  return {
    state: {
      ...state,
      step: "generating",
      draft: request,
      messages: appended.messages,
      nextMessageSeq: appended.nextSeq,
      pendingRequest: request,
      pendingIntroText: introText,
      lastError: [],
      isCustomInputOpen: false,
    },
    effect: { kind: "generate", request },
  };
}

const VALID_SOURCE_STEPS_FOR_ROLE_SELECT: ReadonlySet<ChatStep> = new Set([
  "select_role",
  "coming_soon",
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
      if (!VALID_SOURCE_STEPS_FOR_ROLE_SELECT.has(state.step)) {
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

      if (role.id !== "running-coach") {
        return { state, effect: { kind: "none" } };
      }

      const appended = appendMessages(state, [
        { sender: "user", kind: "text", text: role.title },
        {
          sender: "coach",
          kind: "text",
          text: "了解！『追い込みすぎず、長く伸ばす』週間メニューを一緒に作るね。まず、今の区分はどれ？",
        },
      ]);

      return {
        state: {
          ...state,
          step: "ask_category",
          selectedRoleId: role.id,
          draft: DEFAULT_RUNNING_COACH_REQUEST,
          messages: appended.messages,
          nextMessageSeq: appended.nextSeq,
          pendingRequest: null,
          pendingIntroText: null,
          lastError: [],
          isCustomInputOpen: false,
        },
        effect: { kind: "none" },
      };
    }

    case "set_category": {
      if (state.step !== "ask_category") {
        return { state, effect: { kind: "none" } };
      }
      const appended = appendMessages(state, [
        { sender: "user", kind: "text", text: option.label },
        {
          sender: "coach",
          kind: "text",
          text: "どの種目・距離に向けて練習してる？",
        },
      ]);
      return {
        state: {
          ...state,
          step: "ask_distance",
          draft: { ...state.draft, runnerCategory: option.value },
          messages: appended.messages,
          nextMessageSeq: appended.nextSeq,
          isCustomInputOpen: false,
        },
        effect: { kind: "none" },
      };
    }

    case "set_distance": {
      if (state.step !== "ask_distance") {
        return { state, effect: { kind: "none" } };
      }
      const appended = appendMessages(state, [
        { sender: "user", kind: "text", text: option.label },
        {
          sender: "coach",
          kind: "text",
          text: "今の走力に近いものを選んでね（わからなければおまかせでもOK）。",
        },
      ]);
      return {
        state: {
          ...state,
          step: "ask_level",
          draft: { ...state.draft, targetDistance: option.value },
          messages: appended.messages,
          nextMessageSeq: appended.nextSeq,
          isCustomInputOpen: false,
        },
        effect: { kind: "none" },
      };
    }

    case "set_level":
      if (state.step !== "ask_level") {
        return { state, effect: { kind: "none" } };
      }
      return transitionToSessions(state, option.label, option.value);

    case "set_sessions": {
      if (state.step !== "ask_sessions") {
        return { state, effect: { kind: "none" } };
      }
      const appended = appendMessages(state, [
        { sender: "user", kind: "text", text: option.label },
        {
          sender: "coach",
          kind: "text",
          text: "今の脚や体の疲れ具合はどう？",
        },
      ]);
      return {
        state: {
          ...state,
          step: "ask_fatigue",
          draft: { ...state.draft, weeklySessions: option.value },
          messages: appended.messages,
          nextMessageSeq: appended.nextSeq,
          isCustomInputOpen: false,
        },
        effect: { kind: "none" },
      };
    }

    case "set_fatigue": {
      if (state.step !== "ask_fatigue") {
        return { state, effect: { kind: "none" } };
      }
      const appended = appendMessages(state, [
        { sender: "user", kind: "text", text: option.label },
        {
          sender: "coach",
          kind: "text",
          text: "最後に、特に伝えておきたいことはある？選んだらすぐ週間メニューを作るよ。",
        },
      ]);
      return {
        state: {
          ...state,
          step: "ask_note",
          draft: { ...state.draft, fatigueLevel: option.value },
          messages: appended.messages,
          nextMessageSeq: appended.nextSeq,
          isCustomInputOpen: false,
        },
        effect: { kind: "none" },
      };
    }

    case "set_note":
      if (state.step !== "ask_note") {
        return { state, effect: { kind: "none" } };
      }
      return transitionToGenerating(
        state,
        option.label,
        { ...state.draft, note: option.value },
        null,
      );

    case "open_custom_input":
      return { state: openCustomInput(state), effect: { kind: "none" } };

    case "retry": {
      if (state.step !== "error" || state.pendingRequest === null) {
        return { state, effect: { kind: "none" } };
      }
      return {
        state: {
          ...state,
          step: "generating",
          lastError: [],
          isCustomInputOpen: false,
        },
        effect: { kind: "generate", request: state.pendingRequest },
      };
    }

    case "copy_plan":
      if (state.step !== "delivered") {
        return { state, effect: { kind: "none" } };
      }
      return { state, effect: { kind: "copy_plan" } };

    case "make_lighter": {
      if (state.step !== "delivered") {
        return { state, effect: { kind: "none" } };
      }
      const latestPlan = getLatestDeliveredPlan(state.messages);
      const baseRequest =
        latestPlan?.request ?? state.pendingRequest ?? state.draft;
      const adjustment = buildLighterRequest(baseRequest);
      if (adjustment === null) {
        return { state, effect: { kind: "none" } };
      }
      return transitionToGenerating(
        state,
        adjustment.userLabel,
        adjustment.nextRequest,
        adjustment.coachIntro,
      );
    }

    case "restart_coach": {
      if (state.step !== "delivered" && state.step !== "error") {
        return { state, effect: { kind: "none" } };
      }
      const appended = appendMessages(state, [
        { sender: "user", kind: "text", text: option.label },
        {
          sender: "coach",
          kind: "text",
          text: "OK！新しい条件でもう1回組もう。まず、今の区分はどれ？",
        },
      ]);
      return {
        state: {
          ...state,
          step: "ask_category",
          draft: DEFAULT_RUNNING_COACH_REQUEST,
          messages: appended.messages,
          nextMessageSeq: appended.nextSeq,
          pendingRequest: null,
          pendingIntroText: null,
          lastError: [],
          isCustomInputOpen: false,
        },
        effect: { kind: "none" },
      };
    }

    case "back_to_roles": {
      if (
        state.step !== "coming_soon" &&
        state.step !== "ask_category" &&
        state.step !== "delivered" &&
        state.step !== "error"
      ) {
        return { state, effect: { kind: "none" } };
      }
      const appended = appendMessages(state, [
        { sender: "user", kind: "text", text: option.label },
        { sender: "coach", kind: "text", text: getRolePromptText(roles) },
      ]);
      return {
        state: {
          ...state,
          step: "select_role",
          selectedRoleId: null,
          messages: appended.messages,
          nextMessageSeq: appended.nextSeq,
          pendingRequest: null,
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

  if (state.step === "ask_level") {
    return {
      ok: true,
      transition: transitionToSessions(
        state,
        validation.value,
        validation.value,
      ),
    };
  }

  return {
    ok: true,
    transition: transitionToGenerating(
      state,
      validation.value,
      { ...state.draft, note: validation.value },
      null,
    ),
  };
}

export function completeGeneration(
  state: ChatState,
  response: RunningCoachResponse,
): ChatState {
  if (state.step !== "generating") {
    return state;
  }
  const request = state.pendingRequest ?? state.draft;
  const draftMessages: Parameters<typeof appendMessages>[1] = [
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
      kind: "plan" as const,
      request,
      response,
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
      : ["メニューの作成に失敗しました。少し時間をおいてお試しください。"];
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
