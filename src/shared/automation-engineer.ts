import type { AiUsageSummary } from "./billing.ts";
import type { AppliedPrinciple } from "./knowledge-context.ts";
import {
  type CoachGenerationMode,
  type ValidationResult,
  isBoundedNonEmptyString,
  isOneOf,
  isRecord,
} from "./shift-common.ts";

export type AutomationDomain =
  | "roster_comms"
  | "spreadsheet_ops"
  | "event_ops"
  | "content_docs"
  | "dev_mcp";

export type TeamScale = "solo" | "small_team" | "organization";

export type CurrentTool =
  | "paper_chat"
  | "excel_sheets"
  | "google_forms"
  | "manual_code";

export type TechComfort = "no_code" | "ai_assisted" | "developer";

export type BudgetPolicy = "free_first" | "low_monthly" | "efficiency_first";

export interface AutomationEngineerRequest {
  readonly domain: AutomationDomain;
  readonly teamScale: TeamScale;
  readonly currentTool: CurrentTool;
  readonly painPoint: string;
  readonly techComfort: TechComfort;
  readonly budgetPolicy: BudgetPolicy;
  readonly note: string;
}

export interface StackItem {
  readonly tool: string;
  readonly role: string;
}

export interface RoadmapStep {
  readonly phase: string;
  readonly title: string;
  readonly action: string;
  readonly estimate: string;
}

export interface AutomationBlueprint {
  readonly headline: string;
  readonly recommendedStack: readonly StackItem[];
  readonly roadmap: readonly RoadmapStep[];
  readonly pitfalls: string;
  readonly firstStep: string;
  readonly engineerAdvice: string;
}

export interface AutomationEngineerResponse {
  readonly blueprint: AutomationBlueprint;
  readonly mode: CoachGenerationMode;
  readonly generatedAt: string;
  readonly appliedPrinciples?: readonly AppliedPrinciple[];
  readonly quotaExceeded?: boolean;
  readonly aiUsage?: AiUsageSummary;
}

export interface AutomationSimplerAdjustment {
  readonly nextRequest: AutomationEngineerRequest;
  readonly userLabel: string;
  readonly coachIntro: string;
}

export interface PainPreset {
  readonly value: string;
  readonly label: string;
}

const VALID_DOMAINS: readonly AutomationDomain[] = [
  "roster_comms",
  "spreadsheet_ops",
  "event_ops",
  "content_docs",
  "dev_mcp",
];

const VALID_TEAM_SCALES: readonly TeamScale[] = [
  "solo",
  "small_team",
  "organization",
];

const VALID_CURRENT_TOOLS: readonly CurrentTool[] = [
  "paper_chat",
  "excel_sheets",
  "google_forms",
  "manual_code",
];

const VALID_TECH_COMFORTS: readonly TechComfort[] = [
  "no_code",
  "ai_assisted",
  "developer",
];

const VALID_BUDGET_POLICIES: readonly BudgetPolicy[] = [
  "free_first",
  "low_monthly",
  "efficiency_first",
];

export const MAX_PAIN_POINT_LENGTH = 120;
export const MAX_AUTOMATION_NOTE_LENGTH = 300;

export const DEFAULT_AUTOMATION_ENGINEER_REQUEST: AutomationEngineerRequest = {
  domain: "roster_comms",
  teamScale: "small_team",
  currentTool: "paper_chat",
  painPoint: "LINE連絡の内容を毎回名簿に転記している",
  techComfort: "ai_assisted",
  budgetPolicy: "free_first",
  note: "",
};

export const AUTOMATION_DOMAIN_LABELS: Readonly<
  Record<AutomationDomain, string>
> = {
  roster_comms: "名簿・出欠・連絡",
  spreadsheet_ops: "集計・転記・Excel",
  event_ops: "大会・イベント運営",
  content_docs: "資料作成・情報発信",
  dev_mcp: "開発・AIツール連携",
};

export const AUTOMATION_SCALE_LABELS: Readonly<Record<TeamScale, string>> = {
  solo: "1人で運用",
  small_team: "少人数チーム（2〜10人）",
  organization: "学校・地域・組織（10人〜）",
};

export const AUTOMATION_TOOL_LABELS: Readonly<Record<CurrentTool, string>> = {
  paper_chat: "紙・LINE・口頭連絡が中心",
  excel_sheets: "Excel・スプレッドシート中心",
  google_forms: "Googleフォーム活用中",
  manual_code: "プログラムや自作ツールを一部使っている",
};

export const AUTOMATION_COMFORT_LABELS: Readonly<Record<TechComfort, string>> =
  {
    no_code: "プログラミングなしで進めたい",
    ai_assisted: "AIに手伝ってもらえば少しのコードもOK",
    developer: "自分でコードを書いて運用できる",
  };

export const AUTOMATION_BUDGET_LABELS: Readonly<Record<BudgetPolicy, string>> =
  {
    free_first: "まずは無料枠だけで始めたい",
    low_monthly: "月1,000円程度までならOK",
    efficiency_first: "手間削減の効果を最優先したい",
  };

const PAIN_PRESET_MAP: Readonly<Record<AutomationDomain, readonly string[]>> = {
  roster_comms: [
    "LINE連絡の内容を毎回名簿に転記している",
    "出欠や提出物の確認リマインドが大変",
    "年度替わりの名簿更新に時間がかかる",
    "連絡ミスや見落としがたまに起きる",
  ],
  spreadsheet_ops: [
    "複数シートからのコピペ集計を毎回やっている",
    "表記ゆれや入力ミスをあとから手で直している",
    "週次・月次レポート作成に毎回1時間かかる",
    "どのファイルが最新版か迷いやすい",
  ],
  event_ops: [
    "申込データの整理とエントリー確認が大変",
    "当日の記録・結果速報の反映に手間がかかる",
    "タイムテーブルや係分担の変更連絡が煩雑",
    "終了後の集計・お礼配信が毎回後回しになる",
  ],
  content_docs: [
    "お知らせ文や議事録の下書きを毎回ゼロから書く",
    "SNS・ブログ・配布資料への書き直しが面倒",
    "PDFやメモから要点をまとめる作業が多い",
    "過去のお知らせやノウハウが散らばっている",
  ],
  dev_mcp: [
    "定型リサーチとファイル整理を毎回手でやっている",
    "AIツールと外部データをシンプルにつなぎたい",
    "毎月の費用がかからない小さなWebツールにしたい",
    "更新作業やチェック作業を自動化したい",
  ],
};

export function buildAutomationPainPresets(
  domain: AutomationDomain,
): readonly PainPreset[] {
  return PAIN_PRESET_MAP[domain].map((text) => ({ value: text, label: text }));
}

export function validateAutomationEngineerRequest(
  raw: unknown,
): ValidationResult<AutomationEngineerRequest> {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["リクエスト形式が正しくありません。"] };
  }

  const errors: string[] = [];

  if (!isOneOf(raw.domain, VALID_DOMAINS)) {
    errors.push("課題ジャンルを正しく選択してください。");
  }

  if (!isOneOf(raw.teamScale, VALID_TEAM_SCALES)) {
    errors.push("チーム規模を正しく選択してください。");
  }

  if (!isOneOf(raw.currentTool, VALID_CURRENT_TOOLS)) {
    errors.push("今のやり方を正しく選択してください。");
  }

  const painPoint =
    typeof raw.painPoint === "string" ? raw.painPoint.trim() : "";
  if (painPoint.length === 0) {
    errors.push("一番の困りごとを入力してください。");
  } else if (painPoint.length > MAX_PAIN_POINT_LENGTH) {
    errors.push(
      `困りごとは${MAX_PAIN_POINT_LENGTH}文字以内で入力してください。`,
    );
  }

  if (!isOneOf(raw.techComfort, VALID_TECH_COMFORTS)) {
    errors.push("技術スタイルを正しく選択してください。");
  }

  if (!isOneOf(raw.budgetPolicy, VALID_BUDGET_POLICIES)) {
    errors.push("予算方針を正しく選択してください。");
  }

  let note = "";
  if (raw.note !== undefined) {
    if (typeof raw.note !== "string") {
      errors.push("ひとこと相談は文字列で入力してください。");
    } else {
      note = raw.note.trim();
      if (note.length > MAX_AUTOMATION_NOTE_LENGTH) {
        errors.push(
          `ひとこと相談は${MAX_AUTOMATION_NOTE_LENGTH}文字以内で入力してください。`,
        );
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      domain: raw.domain as AutomationDomain,
      teamScale: raw.teamScale as TeamScale,
      currentTool: raw.currentTool as CurrentTool,
      painPoint,
      techComfort: raw.techComfort as TechComfort,
      budgetPolicy: raw.budgetPolicy as BudgetPolicy,
      note,
    },
  };
}

export function isAutomationBlueprint(
  value: unknown,
): value is AutomationBlueprint {
  if (!isRecord(value)) {
    return false;
  }

  if (
    !isBoundedNonEmptyString(value.headline, 500) ||
    !isBoundedNonEmptyString(value.pitfalls, 2000) ||
    !isBoundedNonEmptyString(value.firstStep, 1500) ||
    !isBoundedNonEmptyString(value.engineerAdvice, 2000) ||
    !Array.isArray(value.recommendedStack) ||
    value.recommendedStack.length < 1 ||
    value.recommendedStack.length > 5 ||
    !Array.isArray(value.roadmap) ||
    value.roadmap.length !== 3
  ) {
    return false;
  }

  const seenTools = new Set<string>();
  const stackValid = value.recommendedStack.every((item) => {
    if (
      !isRecord(item) ||
      !isBoundedNonEmptyString(item.tool, 200) ||
      !isBoundedNonEmptyString(item.role, 500)
    ) {
      return false;
    }
    const normalizedTool = item.tool.trim();
    if (seenTools.has(normalizedTool)) {
      return false;
    }
    seenTools.add(normalizedTool);
    return true;
  });

  const seenPhases = new Set<string>();
  const roadmapValid = value.roadmap.every((item) => {
    if (
      !isRecord(item) ||
      !isBoundedNonEmptyString(item.phase, 100) ||
      !isBoundedNonEmptyString(item.title, 200) ||
      !isBoundedNonEmptyString(item.action, 1500) ||
      !isBoundedNonEmptyString(item.estimate, 120)
    ) {
      return false;
    }
    const normalizedPhase = item.phase.trim();
    if (seenPhases.has(normalizedPhase)) {
      return false;
    }
    seenPhases.add(normalizedPhase);
    return true;
  });

  return stackValid && roadmapValid;
}

function buildRecommendedStack(
  input: AutomationEngineerRequest,
): readonly StackItem[] {
  if (input.techComfort === "developer" || input.domain === "dev_mcp") {
    return [
      {
        tool: "Cloudflare Workers + Hono",
        role: "毎月の費用を抑えて動かせる軽量なWebサービス",
      },
      {
        tool: "TypeScript + 自動チェック",
        role: "入力ミスやズレを自動で防ぐ仕組み",
      },
      {
        tool: "AIツールとの最小連携（MCPなど）",
        role: "定型調査・整形・ドキュメント更新を対話で自動化",
      },
    ];
  }

  if (input.techComfort === "ai_assisted") {
    return [
      {
        tool: "Googleフォーム",
        role: "入力窓口を1つにまとめ、選択式で表記ゆれを防ぐ",
      },
      {
        tool: "Googleスプレッドシート（まとめる表1枚）",
        role: "集計・一覧を関数とテンプレートで自動反映",
      },
      {
        tool: "AIに作ってもらう自動化プログラム",
        role: "通知・定型メール・転記をワンクリックで省力化",
      },
    ];
  }

  return [
    {
      tool: "Googleフォーム",
      role: "紙やLINEの個別連絡をフォーム1本に集約",
    },
    {
      tool: "Googleスプレッドシート（テンプレート化）",
      role: "入力されたデータが自動で一覧化される管理シート",
    },
    {
      tool: "定型文テンプレート + チェックリスト",
      role: "担当者以外でも5分で同じ品質で回せる運用手順",
    },
  ];
}

export function buildRuleBasedAutomationBlueprint(
  input: AutomationEngineerRequest,
): AutomationBlueprint {
  const domainLabel = AUTOMATION_DOMAIN_LABELS[input.domain];
  const recommendedStack = buildRecommendedStack(input);
  const scaleSuffix =
    input.teamScale === "organization"
      ? "（引き継ぎ前提のシンプル構成）"
      : input.teamScale === "solo"
        ? "（管理ゼロ優先の軽量構成）"
        : "（少人数で迷わず回せる構成）";

  const headline =
    input.budgetPolicy === "free_first"
      ? `${domainLabel}は「連絡先を1つにまとめる → 管理する表を1枚にする」無料のシンプル構成からスタート${scaleSuffix}`
      : `${domainLabel}の一番時間がかかる作業から減らし、続けやすいシンプルな道具で自動化${scaleSuffix}`;

  const roadmap: readonly RoadmapStep[] = [
    {
      phase: "Step 1",
      title: "「連絡先」と「管理表」を1か所に決める",
      action: `今の「${input.painPoint}」について、情報が入ってくる場所を1つに絞り、書き込む管理ファイルを1枚に固定します。`,
      estimate: "約30分",
    },
    {
      phase: "Step 2",
      title: "一番面倒な転記1つだけ仕組み化する",
      action: `${recommendedStack[0]?.tool ?? "シンプルな道具"}と${recommendedStack[1]?.tool ?? "管理シート"}をつなぎ、毎回手でコピーしている1箇所だけを自動化します。最初から100%自動化しません。`,
      estimate: "1〜2時間",
    },
    {
      phase: "Step 3",
      title: "1回だけ試して、迷った箇所を削る",
      action:
        "実際に1回ためしに使い、入力しづらかった項目や誰も見ない列を削って手順を3行にまとめます。",
      estimate: "運用後15分",
    },
  ];

  const pitfalls =
    input.teamScale === "organization"
      ? "多機能すぎるツールを入れると、翌年度に引き継げず結局紙やExcelに戻ります。最初に『誰でも3分で入力できるか』を合格基準にしてください。"
      : "いきなり全自動化を目指すと、例外対応だけで疲れてしまいます。まずは『毎月必ず発生する定型8割』だけを自動化し、残り2割は手動で残すのが長く続くコツです。";

  const firstStep =
    input.domain === "dev_mcp"
      ? "今日15分で、いま手作業している手順を「入力 → 変換 → 出力」の3行メモに書き出し、一番小さな処理1つから作ってみましょう。"
      : "今日15分で、直近1回分の作業で『コピペした場所』を3つだけ書き出し、一番回数が多い1つを入力フォーム化してみましょう。";

  const noteLine =
    input.note.length > 0
      ? `「${input.note}」という制約も踏まえて整理しています。`
      : "ツール選びより、運用が続くシンプルさを最優先にしています。";

  return {
    headline,
    recommendedStack,
    roadmap,
    pitfalls,
    firstStep,
    engineerAdvice: `${noteLine}仕組み化って、豪華なシステムを作るより「明日からの手作業が1つ減った」を最速で作るほうが大事かなと思っています。まずは小さく試して育てていきましょう。`,
  };
}

export function buildSimplerAutomationRequest(
  request: AutomationEngineerRequest,
): AutomationSimplerAdjustment | null {
  if (request.techComfort === "developer") {
    return {
      nextRequest: { ...request, techComfort: "ai_assisted" },
      userLabel: "もっとシンプルにする",
      coachIntro:
        "わかりました。管理の手間を減らして、AIに手伝ってもらいながら最小限のコードで作る案に見直しました。",
    };
  }

  if (request.techComfort === "ai_assisted") {
    return {
      nextRequest: { ...request, techComfort: "no_code" },
      userLabel: "もっとシンプルにする",
      coachIntro:
        "わかりました。プログラミング不要で、誰でも引き継げる案に絞ってみました。",
    };
  }

  if (request.budgetPolicy !== "free_first") {
    return {
      nextRequest: { ...request, budgetPolicy: "free_first" },
      userLabel: "もっとシンプルにする",
      coachIntro:
        "わかりました。毎月の費用がかからない無料枠だけで始められる構成にスリム化しました。",
    };
  }

  return null;
}

export function formatAutomationBlueprintAsText(
  input: AutomationEngineerRequest | null,
  blueprint: AutomationBlueprint,
): string {
  const lines = [
    "【レンタルたっちゃん｜仕組み化設計メモ】",
    ...(input !== null
      ? [
          `条件: ${AUTOMATION_DOMAIN_LABELS[input.domain]} / ${AUTOMATION_SCALE_LABELS[input.teamScale]} / ${AUTOMATION_COMFORT_LABELS[input.techComfort]} / ${AUTOMATION_BUDGET_LABELS[input.budgetPolicy]}`,
          `困りごと: ${input.painPoint}`,
        ]
      : []),
    "",
    "■ 仕組み化の方針",
    blueprint.headline,
    "",
    "■ おすすめのシンプルな道具",
    ...blueprint.recommendedStack.map((item) => `- ${item.tool}: ${item.role}`),
    "",
    "■ 3ステップの進め方",
    ...blueprint.roadmap.map(
      (step) =>
        `- ${step.phase} ${step.title}（${step.estimate}）\n  ${step.action}`,
    ),
    "",
    "■ 現場でつまずきやすい注意点",
    blueprint.pitfalls,
    "",
    "■ 今日15分で試せる最初の一歩",
    blueprint.firstStep,
    "",
    "■ たっちゃんの一言",
    blueprint.engineerAdvice,
  ];
  return lines.join("\n");
}
