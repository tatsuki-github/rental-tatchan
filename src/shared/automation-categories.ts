import type { AutomationDomain } from "./automation-engineer.ts";

export type AutomationCategoryId = "blueprint" | "prompt" | "workflow" | "idea";

export interface AutomationCategoryMeta {
  readonly id: AutomationCategoryId;
  readonly title: string;
  readonly shortLabel: string;
  readonly department: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly durationLabel: string;
  readonly quickQuestionCount: number;
  readonly detailedQuestionCount: number;
  readonly defaultDomain: AutomationDomain;
  readonly painQuestionLabel: string;
  readonly painPresets: readonly {
    readonly value: string;
    readonly label: string;
  }[];
  readonly samplePain: string;
  readonly ogTitle: string;
  readonly ogDescription: string;
  readonly shareText: string;
  readonly accent: "indigo" | "emerald" | "sky" | "amber";
}

export const AUTOMATION_CATEGORIES: readonly AutomationCategoryMeta[] = [
  {
    id: "blueprint",
    title: "設計図を作る",
    shortLabel: "設計図",
    department: "作る前の土台整理",
    summary:
      "サイトやアプリ、業務の仕組みを「作り始める前」に整理します。最小構成・機能絞り込み・やらないことを設計メモにします。",
    highlights: [
      "最小1機能（MVP）と画面・データの流れを整理",
      "固定費を抑えたツール構成と『今は作らないこと』を明記",
    ],
    durationLabel: "無料・最短4問〜",
    quickQuestionCount: 4,
    detailedQuestionCount: 7,
    defaultDomain: "dev_mcp",
    painQuestionLabel: "どんなものを作る前の設計図にしたいですか？",
    painPresets: [
      {
        value: "紹介サイト・ポートフォリオの最小構成と公開方法の設計図",
        label: "紹介サイト・ポートフォリオの最小構成",
      },
      {
        value: "自分や少人数で使う小さなWebツール・管理アプリのMVP設計図",
        label: "小さなWebツール・管理アプリの設計図",
      },
      {
        value: "イベント申込・案内・共有の流れを1本化する仕組みの設計図",
        label: "イベント申込・案内ページの構成案",
      },
      {
        value: "既存のシートやフォームをつなぐシンプルな業務設計図",
        label: "フォーム×シート業務の最小構成",
      },
    ],
    samplePain: "紹介サイト・ポートフォリオの最小構成と公開方法の設計図",
    ogTitle: "設計図を作る | 仕組み化担当のたっちゃん",
    ogDescription:
      "サイトやアプリを作り始める前に、4問の選択で最小構成・無料ツール候補・やらないことを設計メモにします。",
    shareText:
      "サイトやアプリを作る前の「最小構成・やらないこと」を4問で設計図にしました。",
    accent: "indigo",
  },
  {
    id: "prompt",
    title: "プロンプトを作る",
    shortLabel: "プロンプト",
    department: "コピペ用AI指示文",
    summary:
      "AIへの依頼が毎回ブレて直す手間を減らします。目的・制約・出力形式を固めた「そのまま貼って使える指示文」を作成します。",
    highlights: [
      "すぐコピペして試せる完成版プロンプトを納品",
      "誤り防止のチェック項目と改善ヒント付き",
    ],
    durationLabel: "無料・最短4問〜",
    quickQuestionCount: 4,
    detailedQuestionCount: 7,
    defaultDomain: "content_docs",
    painQuestionLabel: "AIに毎回どんな作業を頼める指示文にしたいですか？",
    painPresets: [
      {
        value: "箇条書きメモから読みやすいお知らせ・議事録を作るプロンプト",
        label: "メモからお知らせ・議事録の下書き",
      },
      {
        value: "1本の元メモからSNS・ブログ・配布文へ書き分けるプロンプト",
        label: "元メモをSNS・記事へ書き分け",
      },
      {
        value: "コードや構成をレビューしてシンプルに削らせるプロンプト",
        label: "設計・コードのチェックや改善依頼",
      },
      {
        value: "長い資料やPDFから要点と確認事項だけ抜かせるプロンプト",
        label: "資料や長文の要点整理・確認抽出",
      },
    ],
    samplePain: "箇条書きメモから読みやすいお知らせ・議事録を作るプロンプト",
    ogTitle: "プロンプトを作る | 仕組み化担当のたっちゃん",
    ogDescription:
      "4問選ぶだけで、毎回ブレずに使えるコピペ用AI指示文（プロンプト）と最終確認チェックを作成します。",
    shareText:
      "毎回ブレずに動くAIプロンプトと確認チェックを、4問の選択で作成しました。",
    accent: "emerald",
  },
  {
    id: "workflow",
    title: "ラクする手順を調べる",
    shortLabel: "ラクする手順",
    department: "手作業の引き算",
    summary:
      "名簿転記・集計コピペ・イベント運営など、毎回のめんどくさい手作業を減らす「最短3ステップと道具選び」を提案します。",
    highlights: [
      "今あるツールを活かした現実的な3ステップ",
      "自動化せず『手で残す所』とつまずき注意点を明示",
    ],
    durationLabel: "無料・最短4問〜",
    quickQuestionCount: 4,
    detailedQuestionCount: 7,
    defaultDomain: "roster_comms",
    painQuestionLabel: "いちばんラクにしたい手作業はどれですか？",
    painPresets: [
      {
        value: "LINEや紙の連絡内容を毎回名簿に転記している",
        label: "LINE・紙からの名簿転記・出欠確認",
      },
      {
        value: "複数シートからのコピペ集計や表記ゆれの手直しが大変",
        label: "Excel・シートのコピペ集計・手直し",
      },
      {
        value: "イベント申込の整理と当日の変更・結果共有に手間がかかる",
        label: "イベント申込・当日の進行と共有",
      },
      {
        value: "毎回どのファイルが最新版か迷い、探し直しに時間がかかる",
        label: "最新版ファイルの迷子・資料散らばり",
      },
    ],
    samplePain: "LINEや紙の連絡内容を毎回名簿に転記している",
    ogTitle: "ラクする手順を調べる | 仕組み化担当のたっちゃん",
    ogDescription:
      "転記・集計・連絡の手作業を4問選ぶだけで、増やさず減らす最短3ステップと道具選びを整理します。",
    shareText:
      "毎回の転記・集計・連絡を減らす「最短3ステップとやらないこと」を整理しました。",
    accent: "sky",
  },
  {
    id: "idea",
    title: "アイデアを整理する",
    shortLabel: "アイデア整理",
    department: "最初の一歩を絞る",
    summary:
      "「やってみたいことが多くて何から手をつければいい？」を一緒に整理。優先順位と『今日15分で試せる1歩』に絞ります。",
    highlights: [
      "抱えている案を『まず削るもの／試すもの』に仕分け",
      "完璧を目指さず今日15分で動ける最初の一歩を提示",
    ],
    durationLabel: "無料・最短4問〜",
    quickQuestionCount: 4,
    detailedQuestionCount: 7,
    defaultDomain: "content_docs",
    painQuestionLabel: "いま頭の中にあるモヤモヤはどれに近いですか？",
    painPresets: [
      {
        value: "作りたいサイトやツールのアイデアが多くて何から始めるか迷う",
        label: "作りたい案が多くて順番が決められない",
      },
      {
        value: "AIを普段の作業や発信に取り入れたいが使いどころが曖昧",
        label: "AIをどこから使えばいいか分からない",
      },
      {
        value: "毎回大変だが『仕組み化するほどか』の線引きで迷っている",
        label: "仕組み化するべきか・手作業でいいか迷う",
      },
      {
        value: "小さく公開して反応を見るためのテーマや範囲を絞りたい",
        label: "小さく出して試す範囲を絞り込みたい",
      },
    ],
    samplePain: "作りたいサイトやツールのアイデアが多くて何から始めるか迷う",
    ogTitle: "アイデアを整理する | 仕組み化担当のたっちゃん",
    ogDescription:
      "何から手をつければいいか迷うアイデアを4問で整理し、優先順位と今日15分の最初の一歩に絞ります。",
    shareText:
      "やりたかったアイデアを4問で仕分けして、「今日15分の最初の一歩」に絞りました。",
    accent: "amber",
  },
] as const;

export const VALID_AUTOMATION_CATEGORY_IDS: readonly AutomationCategoryId[] =
  AUTOMATION_CATEGORIES.map((item) => item.id);

export const AUTOMATION_CATEGORY_LABELS: Readonly<
  Record<AutomationCategoryId, string>
> = {
  blueprint: "設計図を作る",
  prompt: "プロンプトを作る",
  workflow: "ラクする手順を調べる",
  idea: "アイデアを整理する",
};

export function findAutomationCategoryById(
  id: AutomationCategoryId | null | undefined,
): AutomationCategoryMeta | undefined {
  if (!id) {
    return undefined;
  }
  return AUTOMATION_CATEGORIES.find((item) => item.id === id);
}

export function resolveAutomationCategoryIdFromParam(
  raw: string | null | undefined,
): AutomationCategoryId | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim().toLowerCase();
  const match = AUTOMATION_CATEGORIES.find((item) => item.id === trimmed);
  return match ? match.id : null;
}

export function buildUrlWithCategory(
  pathname: string,
  search: string,
  hash: string,
  categoryId: AutomationCategoryId | null,
): string {
  const params = new URLSearchParams(search);
  params.delete("role");
  if (categoryId) {
    params.set("category", categoryId);
  } else {
    params.delete("category");
  }
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}
