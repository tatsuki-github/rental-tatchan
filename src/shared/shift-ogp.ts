import {
  type AutomationCategoryId,
  findAutomationCategoryById,
} from "./automation-categories.ts";
import { SHIFT_ROLES, type ShiftRoleId } from "./shifts.ts";

export interface ShiftOgpMeta {
  readonly roleId: ShiftRoleId;
  readonly title: string;
  readonly description: string;
  readonly url: string;
  readonly imageUrl: string;
  readonly imageAlt: string;
}

const CANONICAL_ORIGIN = "https://rental.tatchan.app";

const SHIFT_OGP_DETAILS: Readonly<
  Record<
    ShiftRoleId,
    {
      readonly title: string;
      readonly description: string;
      readonly imagePath: string;
      readonly imageAlt: string;
    }
  >
> = {
  "running-coach": {
    title: "陸上コーチのたっちゃん | レンタルたっちゃん",
    description:
      "ランナー区分・目標・疲労度を選ぶだけで、「追い込みすぎず、長く伸ばす」7日間メニューを作成。カレンダー追加・印刷対応。",
    imagePath: "/og-running-coach.png",
    imageAlt:
      "陸上コーチのたっちゃん — 追い込みすぎず、長く伸ばす7日間メニューを選択式チャットで作成",
  },
  "whyly-tutor": {
    title: "家庭教師のたっちゃん | レンタルたっちゃん",
    description:
      "中学生向けに、教科・つまずき方を選ぶだけで、答えをすぐ渡さず「なぜ」から納得する3ステップ解説と確認ミニ問題を作成。",
    imagePath: "/og-whyly-tutor.png",
    imageAlt:
      "家庭教師のたっちゃん — 答えをすぐ渡さず「なぜ」から導く3ステップ解説を選択式チャットで作成",
  },
  "automation-engineer": {
    title: "仕組み化担当のたっちゃん | レンタルたっちゃん",
    description:
      "設計図・プロンプト・ラクする手順・アイデア整理の4つから選ぶだけ。無料・最短4問でその場で使える設計メモを作成。",
    imagePath: "/og-automation-engineer.png",
    imageAlt:
      "仕組み化担当のたっちゃん — 作る前のモヤモヤを4問で『使える設計メモ』に整理",
  },
  "life-counselor": {
    title: "相談役のたっちゃん | レンタルたっちゃん",
    description:
      "仕事・人間関係・迷いや疲れを選択式で整理。答えを押し付けず、大事にしたい軸・選択肢・無理のない小さな一歩を言葉にします。",
    imagePath: "/og-life-counselor.png",
    imageAlt:
      "相談役のたっちゃん — 答えを押し付けず、頭の中を静かに整理する対話ノートを選択式チャットで作成",
  },
};

function resolveSafeOgpOrigin(origin: string): string {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Fallback to canonical origin.
  }
  return CANONICAL_ORIGIN;
}

export function getCategoryOgpMeta(
  categoryId: AutomationCategoryId,
  origin: string = CANONICAL_ORIGIN,
): ShiftOgpMeta {
  const safeOrigin = resolveSafeOgpOrigin(origin);
  const category = findAutomationCategoryById(categoryId);
  if (!category) {
    return getShiftOgpMeta("automation-engineer", safeOrigin);
  }
  return {
    roleId: "automation-engineer",
    title: `${category.ogTitle} | レンタルたっちゃん`,
    description: category.ogDescription,
    url: `${safeOrigin}/?category=${category.id}`,
    imageUrl: `${safeOrigin}/og-automation-engineer.png`,
    imageAlt: `${category.title} — ${category.ogDescription}`,
  };
}

export function resolveShiftRoleIdFromParam(
  rawRole: string | null | undefined,
): ShiftRoleId | null {
  if (!rawRole) {
    return null;
  }
  const trimmed = rawRole.trim();
  const role = SHIFT_ROLES.find((item) => item.id === trimmed);
  return role && role.status === "available" ? role.id : null;
}

export function getShiftOgpMeta(
  roleId: ShiftRoleId,
  origin: string = CANONICAL_ORIGIN,
): ShiftOgpMeta {
  let safeOrigin = CANONICAL_ORIGIN;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      safeOrigin = parsed.origin;
    }
  } catch {
    safeOrigin = CANONICAL_ORIGIN;
  }

  const detail = Object.hasOwn(SHIFT_OGP_DETAILS, roleId)
    ? SHIFT_OGP_DETAILS[roleId]
    : SHIFT_OGP_DETAILS["running-coach"];

  return {
    roleId,
    title: detail.title,
    description: detail.description,
    url: `${safeOrigin}/?role=${roleId}`,
    imageUrl: `${safeOrigin}${detail.imagePath}`,
    imageAlt: detail.imageAlt,
  };
}
