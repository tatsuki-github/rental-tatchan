export type ShiftRoleId =
  | "running-coach"
  | "whyly-tutor"
  | "automation-engineer"
  | "life-counselor";

export type ShiftStatus = "available" | "coming_soon";

export type ShiftFilter = "all" | ShiftStatus;

export interface ShiftRole {
  readonly id: ShiftRoleId;
  readonly title: string;
  readonly department: string;
  readonly status: ShiftStatus;
  readonly summary: string;
  readonly pricingHint: string;
  readonly highlights: readonly string[];
}

export const SHIFT_ROLES: readonly ShiftRole[] = [
  {
    id: "running-coach",
    title: "陸上コーチのたっちゃん",
    department: "ランニング・部活指導枠",
    status: "available",
    summary:
      "追い込みすぎず、長く楽しく伸ばす方針で練習メニューやレース調整を一緒に組み立てます。",
    pricingHint: "無料（1日3回までAI作成） / Plus 月額 ¥480（税込）",
    highlights: [
      "目標タイムと疲労度に合わせた週間メニュー設計",
      "中学生・市民ランナー向けの無理のない継続アドバイス",
      "ランニングウォッチ（Garmin等）の記録の見方とペース配分相談",
    ],
  },
  {
    id: "whyly-tutor",
    title: "家庭教師のたっちゃん",
    department: "学習・思考整理枠",
    status: "available",
    summary:
      "中学生向けに、答えをすぐ教えず「なぜそうなるのか」の原理と思考のズレを段階的にほどいて腹落ちさせます。",
    pricingHint: "無料（1日3回までAI作成） / Plus 月額 ¥480（税込）",
    highlights: [
      "つまずきの原因をピンポイントで言語化",
      "中学生向けの対話型ステップ解説",
      "丸暗記に頼らない納得ベースの確認問題",
    ],
  },
  {
    id: "automation-engineer",
    title: "仕組み化担当のたっちゃん",
    department: "AI・開発壁打ち枠",
    status: "available",
    summary:
      "紙や手作業の地域運営・日々の作業を、AIや手軽なツール・小さなWebアプリでラクにする方法を一緒に考えます。",
    pricingHint: "無料（1日3回までAI作成） / Plus 月額 ¥480（税込）",
    highlights: [
      "AIツールを使って手作業を減らすシンプルな方法の提案",
      "毎月の費用を抑えた小さなWebツールづくりの相談",
      "名簿・大会運営など現場業務の省力化設計",
    ],
  },
  {
    id: "life-counselor",
    title: "相談役のたっちゃん",
    department: "対話・頭の中整理枠",
    status: "available",
    summary:
      "答えを押し付けず、気持ちを温かく受け止めながら「大事にしたい軸・選択肢・小さな一歩」を一緒に整理します。",
    pricingHint: "無料（1日3回までAI作成） / Plus 月額 ¥480（税込）",
    highlights: [
      "仕事・人間関係・将来不安のモヤモヤ整理",
      "白黒つけすぎず、無理なく選べる案を比べて整理",
      "しんどいときは休養・専門窓口を最優先する安心設計",
    ],
  },
] as const;

export function filterShiftRoles(
  roles: readonly ShiftRole[],
  filter: ShiftFilter,
): readonly ShiftRole[] {
  switch (filter) {
    case "all":
      return [...roles];
    case "available":
    case "coming_soon":
      return roles.filter((role) => role.status === filter);
    default: {
      const exhaustiveCheck: never = filter;
      return exhaustiveCheck;
    }
  }
}

export function countShiftsByStatus(
  roles: readonly ShiftRole[],
): Readonly<Record<ShiftFilter, number>> {
  let available = 0;
  let comingSoon = 0;

  for (const role of roles) {
    if (role.status === "available") {
      available += 1;
    } else {
      comingSoon += 1;
    }
  }

  return {
    all: roles.length,
    available,
    coming_soon: comingSoon,
  };
}

export interface ShiftQuickMeta {
  readonly durationLabel: string;
  readonly questionCount: number;
  readonly quickQuestionCount: number;
}

export const SHIFT_QUICK_META: Readonly<Record<ShiftRoleId, ShiftQuickMeta>> = {
  "running-coach": {
    durationLabel: "無料・約1〜2分",
    questionCount: 15,
    quickQuestionCount: 6,
  },
  "whyly-tutor": {
    durationLabel: "無料・約1分",
    questionCount: 7,
    quickQuestionCount: 4,
  },
  "automation-engineer": {
    durationLabel: "無料・約1〜2分",
    questionCount: 9,
    quickQuestionCount: 5,
  },
  "life-counselor": {
    durationLabel: "無料・約1分",
    questionCount: 7,
    quickQuestionCount: 4,
  },
};

export function getShiftQuickMeta(roleId: ShiftRoleId): ShiftQuickMeta {
  return SHIFT_QUICK_META[roleId];
}

export function findShiftRoleById(
  roles: readonly ShiftRole[],
  id: ShiftRoleId | null,
): ShiftRole | undefined {
  if (id === null) {
    return undefined;
  }
  return roles.find((role) => role.id === id);
}
