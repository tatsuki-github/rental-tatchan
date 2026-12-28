import type { ShiftRoleId } from "../shared/shifts.ts";

export interface ShiftThemeTokens {
  readonly shortLabel: string;
  readonly avatarBg: string;
  readonly primaryBg: string;
  readonly primaryHoverBg: string;
  readonly primaryBorder: string;
  readonly softBg: string;
  readonly accentText: string;
  readonly accentBadgeText: string;
  readonly accentBadgeBorder: string;
  readonly accentHoverBg: string;
  readonly accentHoverBorder: string;
  readonly topBar: string;
  readonly hoverTopBar: string;
  readonly progressFill: string;
  readonly focusOutline: string;
  readonly cardFocusOutline: string;
  readonly iconBg: string;
  readonly iconText: string;
  readonly connectorLine: string;
}

const DEFAULT_THEME: ShiftThemeTokens = {
  shortLabel: "たっちゃん",
  avatarBg: "bg-emerald-700",
  primaryBg: "bg-emerald-700",
  primaryHoverBg: "hover:bg-emerald-800",
  primaryBorder: "border-emerald-700",
  softBg: "bg-emerald-50/70",
  accentText: "text-emerald-800",
  accentBadgeText: "text-emerald-800",
  accentBadgeBorder: "border-emerald-200",
  accentHoverBg: "hover:bg-emerald-50",
  accentHoverBorder: "hover:border-emerald-400",
  topBar: "border-t-emerald-600",
  hoverTopBar: "hover:border-t-emerald-600",
  progressFill: "bg-emerald-700",
  focusOutline: "focus-visible:outline-emerald-700",
  cardFocusOutline: "has-[button:focus-visible]:outline-emerald-700",
  iconBg: "bg-emerald-50",
  iconText: "text-emerald-700",
  connectorLine: "bg-emerald-200",
};

const SHIFT_THEMES: Readonly<Record<ShiftRoleId, ShiftThemeTokens>> = {
  "running-coach": {
    shortLabel: "陸上コーチ",
    avatarBg: "bg-emerald-700",
    primaryBg: "bg-emerald-700",
    primaryHoverBg: "hover:bg-emerald-800",
    primaryBorder: "border-emerald-700",
    softBg: "bg-emerald-50/70",
    accentText: "text-emerald-900",
    accentBadgeText: "text-emerald-800",
    accentBadgeBorder: "border-emerald-200",
    accentHoverBg: "hover:bg-emerald-50",
    accentHoverBorder: "hover:border-emerald-400",
    topBar: "border-t-emerald-600",
    hoverTopBar: "hover:border-t-emerald-600",
    progressFill: "bg-emerald-700",
    focusOutline: "focus-visible:outline-emerald-700",
    cardFocusOutline: "has-[button:focus-visible]:outline-emerald-700",
    iconBg: "bg-emerald-50",
    iconText: "text-emerald-700",
    connectorLine: "bg-emerald-200",
  },
  "whyly-tutor": {
    shortLabel: "家庭教師",
    avatarBg: "bg-sky-700",
    primaryBg: "bg-sky-700",
    primaryHoverBg: "hover:bg-sky-800",
    primaryBorder: "border-sky-700",
    softBg: "bg-sky-50/70",
    accentText: "text-sky-900",
    accentBadgeText: "text-sky-900",
    accentBadgeBorder: "border-sky-200",
    accentHoverBg: "hover:bg-sky-50",
    accentHoverBorder: "hover:border-sky-400",
    topBar: "border-t-sky-600",
    hoverTopBar: "hover:border-t-sky-600",
    progressFill: "bg-sky-700",
    focusOutline: "focus-visible:outline-sky-700",
    cardFocusOutline: "has-[button:focus-visible]:outline-sky-700",
    iconBg: "bg-sky-50",
    iconText: "text-sky-700",
    connectorLine: "bg-sky-200",
  },
  "automation-engineer": {
    shortLabel: "仕組み化担当",
    avatarBg: "bg-indigo-700",
    primaryBg: "bg-indigo-700",
    primaryHoverBg: "hover:bg-indigo-800",
    primaryBorder: "border-indigo-700",
    softBg: "bg-indigo-50/70",
    accentText: "text-indigo-900",
    accentBadgeText: "text-indigo-900",
    accentBadgeBorder: "border-indigo-200",
    accentHoverBg: "hover:bg-indigo-50",
    accentHoverBorder: "hover:border-indigo-400",
    topBar: "border-t-indigo-600",
    hoverTopBar: "hover:border-t-indigo-600",
    progressFill: "bg-indigo-700",
    focusOutline: "focus-visible:outline-indigo-700",
    cardFocusOutline: "has-[button:focus-visible]:outline-indigo-700",
    iconBg: "bg-indigo-50",
    iconText: "text-indigo-700",
    connectorLine: "bg-indigo-200",
  },
  "life-counselor": {
    shortLabel: "人生相談",
    avatarBg: "bg-teal-700",
    primaryBg: "bg-teal-700",
    primaryHoverBg: "hover:bg-teal-800",
    primaryBorder: "border-teal-700",
    softBg: "bg-teal-50/70",
    accentText: "text-teal-900",
    accentBadgeText: "text-teal-900",
    accentBadgeBorder: "border-teal-200",
    accentHoverBg: "hover:bg-teal-50",
    accentHoverBorder: "hover:border-teal-400",
    topBar: "border-t-teal-600",
    hoverTopBar: "hover:border-t-teal-600",
    progressFill: "bg-teal-700",
    focusOutline: "focus-visible:outline-teal-700",
    cardFocusOutline: "has-[button:focus-visible]:outline-teal-700",
    iconBg: "bg-teal-50",
    iconText: "text-teal-700",
    connectorLine: "bg-teal-200",
  },
};

export function getShiftTheme(roleId: ShiftRoleId | null): ShiftThemeTokens {
  if (roleId === null) {
    return DEFAULT_THEME;
  }
  switch (roleId) {
    case "running-coach":
    case "whyly-tutor":
    case "automation-engineer":
    case "life-counselor":
      return SHIFT_THEMES[roleId];
    default: {
      const exhaustiveCheck: never = roleId;
      return exhaustiveCheck;
    }
  }
}
