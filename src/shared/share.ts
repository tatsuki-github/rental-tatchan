import {
  type AutomationCategoryId,
  findAutomationCategoryById,
} from "./automation-categories.ts";
import { SHIFT_ROLES, type ShiftRoleId, findShiftRoleById } from "./shifts.ts";

const CANONICAL_APP_ORIGIN = "https://rental.tatchan.app";

const ROLE_SHARE_PITCH: Readonly<Record<ShiftRoleId, string>> = {
  "running-coach":
    "「陸上コーチのたっちゃん」で週間練習メニューを壁打ちしました。タップ中心で無理なく整理できます。",
  "whyly-tutor":
    "「家庭教師のたっちゃん」でつまずきの「なぜ」を段階的に整理しました。タップ中心で試せます。",
  "automation-engineer":
    "「仕組み化担当のたっちゃん」で設計メモを作りました。4問選ぶだけでその場でコピーして使えます。",
  "life-counselor":
    "「相談役のたっちゃん」で頭の中を整理する対話を試しました。答えを押し付けずに寄り添ってくれます。",
};

function resolveSafeOrigin(origin: string | undefined): string {
  if (!origin) {
    return CANONICAL_APP_ORIGIN;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Fall back to canonical production origin.
  }
  return CANONICAL_APP_ORIGIN;
}

export function buildCategoryShareUrl(
  categoryId: AutomationCategoryId,
  origin?: string,
): string {
  const safeOrigin = resolveSafeOrigin(origin);
  const url = new URL("/", safeOrigin);
  url.searchParams.set("category", categoryId);
  return url.toString();
}

export function buildCategoryShareText(
  categoryId: AutomationCategoryId,
): string {
  const meta = findAutomationCategoryById(categoryId);
  const body =
    meta?.shareText ??
    "作る前のモヤモヤを4問で「使える設計メモ」に整理しました。";
  return `${body} #レンタルたっちゃん`;
}

/**
 * Public-safe deep link to the shift or category; never embeds consultation inputs or private notes.
 */
export function buildShiftShareUrl(
  roleId: ShiftRoleId,
  origin?: string,
  categoryId?: AutomationCategoryId | null,
): string {
  if (roleId === "automation-engineer" && categoryId) {
    return buildCategoryShareUrl(categoryId, origin);
  }
  const safeOrigin = resolveSafeOrigin(origin);
  const url = new URL("/", safeOrigin);
  url.searchParams.set("role", roleId);
  return url.toString();
}

/**
 * Public-safe share copy intentionally excludes user answers, notes, and distress context.
 */
export function buildShiftShareText(
  roleId: ShiftRoleId,
  categoryId?: AutomationCategoryId | null,
): string {
  if (roleId === "automation-engineer" && categoryId) {
    return buildCategoryShareText(categoryId);
  }
  const role = findShiftRoleById(SHIFT_ROLES, roleId);
  const fallback = role
    ? `「${role.title}」で壁打ちしました。タップ中心で試せます。`
    : "「レンタルたっちゃん」で壁打ちしました。タップ中心で試せます。";
  return `${Object.hasOwn(ROLE_SHARE_PITCH, roleId) ? ROLE_SHARE_PITCH[roleId] : fallback} #レンタルたっちゃん`;
}

export function buildXShareUrl(
  roleId: ShiftRoleId,
  origin?: string,
  categoryId?: AutomationCategoryId | null,
): string {
  const shareUrl = buildShiftShareUrl(roleId, origin, categoryId);
  const params = new URLSearchParams({
    text: buildShiftShareText(roleId, categoryId),
    url: shareUrl,
  });
  return `https://x.com/intent/tweet?${params.toString()}`;
}

export function buildLineShareUrl(
  roleId: ShiftRoleId,
  origin?: string,
  categoryId?: AutomationCategoryId | null,
): string {
  const shareUrl = buildShiftShareUrl(roleId, origin, categoryId);
  const params = new URLSearchParams({
    text: `${buildShiftShareText(roleId, categoryId)}\n${shareUrl}`,
  });
  return `https://line.me/R/share?${params.toString()}`;
}
