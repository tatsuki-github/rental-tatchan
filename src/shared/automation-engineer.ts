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

export type TaskFrequency = "daily" | "weekly" | "monthly" | "event_irregular";

export type DataRiskLevel =
  | "pii_money"
  | "external_comms"
  | "internal_only"
  | "public_ok";

export type AutomationIntent = "blueprint" | "prompt" | "workflow" | "idea";

const VALID_AUTOMATION_INTENTS: readonly AutomationIntent[] = [
  "blueprint",
  "prompt",
  "workflow",
  "idea",
];

export const AUTOMATION_INTENT_LABELS: Readonly<
  Record<AutomationIntent, string>
> = {
  blueprint: "設計図を作る",
  prompt: "プロンプトを作る",
  workflow: "ラクする手順を調べる",
  idea: "アイデアを整理する",
};

export interface AutomationEngineerRequest {
  readonly domain: AutomationDomain;
  readonly intent?: AutomationIntent;
  readonly teamScale: TeamScale;
  readonly currentTool: CurrentTool;
  readonly painPoint: string;
  readonly techComfort: TechComfort;
  readonly budgetPolicy: BudgetPolicy;
  readonly frequency?: TaskFrequency;
  readonly dataRisk?: DataRiskLevel;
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
  readonly keepManual?: string;
  readonly pitfalls: string;
  readonly firstStep: string;
  readonly starterPrompt?: string;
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

const VALID_TASK_FREQUENCIES: readonly TaskFrequency[] = [
  "daily",
  "weekly",
  "monthly",
  "event_irregular",
];

const VALID_DATA_RISKS: readonly DataRiskLevel[] = [
  "pii_money",
  "external_comms",
  "internal_only",
  "public_ok",
];

export const AUTOMATION_FREQUENCY_LABELS: Readonly<
  Record<TaskFrequency, string>
> = {
  daily: "毎日（数分〜30分）",
  weekly: "週に数回（30分〜2時間）",
  monthly: "月1回・季節ごと",
  event_irregular: "イベント・不定期",
};

export const AUTOMATION_RISK_LABELS: Readonly<Record<DataRiskLevel, string>> = {
  pii_money: "個人情報・お金を含む（人間確認必須）",
  external_comms: "社外・保護者への連絡を含む",
  internal_only: "チーム内・自分だけのメモ",
  public_ok: "公開してよい情報だけ",
};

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

  let frequency: TaskFrequency | undefined;
  if (raw.frequency !== undefined) {
    if (!isOneOf(raw.frequency, VALID_TASK_FREQUENCIES)) {
      errors.push("作業頻度を正しく選択してください。");
    } else {
      frequency = raw.frequency;
    }
  }

  let dataRisk: DataRiskLevel | undefined;
  if (raw.dataRisk !== undefined) {
    if (!isOneOf(raw.dataRisk, VALID_DATA_RISKS)) {
      errors.push("扱う情報のリスクを正しく選択してください。");
    } else {
      dataRisk = raw.dataRisk;
    }
  }

  let intent: AutomationIntent | undefined;
  if (raw.intent !== undefined) {
    if (!isOneOf(raw.intent, VALID_AUTOMATION_INTENTS)) {
      errors.push("カテゴリを正しく選択してください。");
    } else {
      intent = raw.intent;
    }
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
      ...(intent !== undefined ? { intent } : {}),
      teamScale: raw.teamScale as TeamScale,
      currentTool: raw.currentTool as CurrentTool,
      painPoint,
      techComfort: raw.techComfort as TechComfort,
      budgetPolicy: raw.budgetPolicy as BudgetPolicy,
      ...(frequency !== undefined ? { frequency } : {}),
      ...(dataRisk !== undefined ? { dataRisk } : {}),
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

  const optionalFieldsValid =
    (value.keepManual === undefined ||
      isBoundedNonEmptyString(value.keepManual, 1000)) &&
    (value.starterPrompt === undefined ||
      isBoundedNonEmptyString(value.starterPrompt, 1000));

  return stackValid && roadmapValid && optionalFieldsValid;
}

interface DomainBlueprintTemplate {
  readonly headline: (input: AutomationEngineerRequest) => string;
  readonly stack: (input: AutomationEngineerRequest) => readonly StackItem[];
  readonly roadmap: (
    input: AutomationEngineerRequest,
  ) => readonly RoadmapStep[];
  readonly keepManual: (input: AutomationEngineerRequest) => string;
  readonly firstStep: (input: AutomationEngineerRequest) => string;
  readonly starterPrompt: (input: AutomationEngineerRequest) => string;
}

function getScaleLabel(teamScale: TeamScale): string {
  if (teamScale === "organization") return "引き継ぎ前提";
  if (teamScale === "solo") return "管理ゼロ優先";
  return "少人数で迷わず回る";
}

function getBudgetNote(budgetPolicy: BudgetPolicy): string {
  if (budgetPolicy === "free_first") return "無料枠のみ";
  if (budgetPolicy === "low_monthly") return "月1,000円以内の実用枠";
  return "手間削減を優先した実用構成";
}

function resolvePainSnippet(painPoint: string): string {
  const trimmed = painPoint.trim();
  return trimmed.length > 0 ? trimmed : "今のいちばん手間がかかる作業";
}

function buildDomainBlueprintTemplate(
  input: AutomationEngineerRequest,
): DomainBlueprintTemplate {
  const hasForms = input.currentTool === "google_forms";
  const hasSheets = input.currentTool === "excel_sheets";
  const pain = resolvePainSnippet(input.painPoint);
  const scaleTag = getScaleLabel(input.teamScale);
  const budgetTag = getBudgetNote(input.budgetPolicy);

  switch (input.domain) {
    case "roster_comms":
      return {
        headline: () =>
          hasForms
            ? `名簿・連絡は既存のGoogleフォームを活かし、確認とリマインドだけ半自動化（${scaleTag}）`
            : `名簿・連絡は「受付窓口1つ＋名簿1枚」に集約し、転記と確認漏れを減らす（${scaleTag}・${budgetTag}）`,
        stack: () => {
          if (input.techComfort === "developer") {
            return [
              {
                tool: hasForms
                  ? "既存Googleフォーム + スプレッドシート"
                  : "Googleフォーム + スプレッドシート",
                role: "回答を自動で1枚の最新名簿へ集約する土台",
              },
              {
                tool: "Google Apps Script（トリガー）",
                role: "未回答者の抽出・定型リマインド文の自動作成",
              },
              {
                tool: "LINE Messaging API / メール下書き",
                role: "送信前の確認だけ人が行う安全な通知連携",
              },
            ];
          }
          if (input.techComfort === "ai_assisted") {
            return [
              {
                tool: hasForms
                  ? "既存のGoogleフォーム（項目を3〜5個に整理）"
                  : "Googleフォーム",
                role: "個別連絡を1か所にまとめ、選択式で表記ゆれを防止",
              },
              {
                tool: "Googleスプレッドシート（回答シート＋集計1枚）",
                role: "FILTER・COUNTIF関数で未提出・欠席を自動一覧化",
              },
              {
                tool: "Google Apps Script（AIで作成する最小通知）",
                role: "未回答者リストの下書き作成や定期確認を省力化",
              },
            ];
          }
          return [
            {
              tool: hasForms
                ? "既存のGoogleフォーム（選択式に統一）"
                : "Googleフォーム",
              role: "LINEや紙からの個別転記をゼロに近づける受付口",
            },
            {
              tool: "Googleスプレッドシート（最新名簿タブ1枚）",
              role: "回答結果が自動で並び、条件付き書式で未提出が目立つ表",
            },
            {
              tool: "定型リマインド文メモ（コピペ用3種）",
              role: "未回答・前日案内・変更連絡を誰でも同じ温度で送れる",
            },
          ];
        },
        roadmap: () => [
          {
            phase: "Step 1",
            title: hasForms
              ? "既存フォームの項目と名簿タブを整理する"
              : "受付窓口と最新名簿を1組に絞る",
            action: hasForms
              ? `「${pain}」を解決するため、すでに使っているGoogleフォームで自由記述を減らし、名前・日付などを選択式に揃えます。`
              : `「${pain}」について、連絡が入ってくる窓口を1本に決め、書き込む最新名簿を1枚だけ固定します。`,
            estimate: "約30分",
          },
          {
            phase: "Step 2",
            title: "未確認・転記の1か所だけ自動抽出する",
            action:
              input.painPoint.includes("リマインド") ||
              input.painPoint.includes("見落とし")
                ? "スプレッドシートのCOUNTIF/FILTER関数で「まだ出していない人」が自動で上に出る確認欄を1つだけ作ります。"
                : "フォーム回答がそのまま名簿タブに並ぶようにし、毎回のコピペ転記を1か所だけなくします。",
            estimate: "1時間",
          },
          {
            phase: "Step 3",
            title: "1〜2人の担当で試して不要項目を削る",
            action:
              "全員に一斉導入せず、一番困っている1〜2人で1回だけ回して、迷った入力項目を削り手順を3行にまとめます。",
            estimate: "運用後15分",
          },
        ],
        keepManual: () =>
          "体調不良・遅刻・個別事情への返信や、対外的なお詫び・お断りの文面は自動送信せず、必ず人が目で見て温度を乗せます。",
        firstStep: () =>
          hasForms
            ? "今日15分で、既存のGoogleフォームを開いて『毎回あとから手で直している自由記述欄』を1つだけ選択式に変えてみましょう。"
            : "今日15分で、直近の連絡10件を見て『毎回同じことを聞いている項目』を3つだけ書き出し、質問項目にしてみましょう。",
        starterPrompt: () =>
          `対象: ${AUTOMATION_SCALE_LABELS[input.teamScale]} / 現状: ${AUTOMATION_TOOL_LABELS[input.currentTool]}\n困りごと: ${pain}\n条件: ${AUTOMATION_COMFORT_LABELS[input.techComfort]}・${AUTOMATION_BUDGET_LABELS[input.budgetPolicy]}\n\n既存の道具をできるだけ活かして、転記や確認漏れを減らす最小構成（使う関数やフォーム項目案・手で残す作業）を3ステップで提案してください。`,
      };

    case "spreadsheet_ops": {
      const isVersionConfusion =
        input.painPoint.includes("最新版") ||
        input.painPoint.includes("ファイル");
      const isNormalization =
        input.painPoint.includes("表記ゆれ") ||
        input.painPoint.includes("入力ミス");
      const isReport =
        input.painPoint.includes("レポート") ||
        input.painPoint.includes("月次") ||
        input.painPoint.includes("週次");
      return {
        headline: () =>
          isVersionConfusion
            ? `集計・管理は「置き場所1か所＋命名ルール1行」で最新版迷子を終わらせる（${scaleTag}）`
            : isNormalization
              ? `集計・転記は「入力ルール＋エラー強調」で手直し作業を上流から消す（${scaleTag}・${budgetTag}）`
              : `集計・転記は「元シートを変えず1枚の集計タブへ集める」最小構成にする（${scaleTag}・${budgetTag}）`,
        stack: () => {
          if (isVersionConfusion) {
            return [
              {
                tool: "Googleドライブ（共有フォルダ1か所）",
                role: "メール添付や個人デスクトップ保存をやめ、正本を1か所に集約",
              },
              {
                tool: "ファイル命名ルール（YYYYMM_名称）＋URL固定ブックマーク",
                role: "開けば必ず最新版に辿り着く目印づくり",
              },
              {
                tool: "更新履歴メモタブ（1行記録）",
                role: "誰が・いつ・何を変えたか10秒で確認可能",
              },
            ];
          }
          if (input.techComfort === "developer") {
            return [
              {
                tool: hasSheets
                  ? "既存スプレッドシート / Excel（原本シート固定）"
                  : "Googleスプレッドシート（データ原本＋集計タブ）",
                role: "手入力データと集計ロジックを明確に分離",
              },
              {
                tool: "Google Apps Script または Python / TypeScript スクリプト",
                role: "複数シート統合・表記ゆれ整形をワンクリック実行",
              },
              {
                tool: "入力規則（バリデーション）+ 異常値アラート",
                role: "壊れたデータが集計へ混ざる前に自動検知",
              },
            ];
          }
          return [
            {
              tool: hasSheets
                ? "既存のExcel / スプレッドシート（入力規則＋関数）"
                : "Googleスプレッドシート（テンプレート1枚）",
              role: isNormalization
                ? "プルダウン選択と条件付き書式で表記ゆれをその場で防止"
                : "XLOOKUP・SUMIFS・QUERYで手コピペ集計を自動化",
            },
            {
              tool: isReport
                ? "定型レポートタブ（印刷/PDF用レイアウト固定）"
                : "IMPORTRANGE / ピボットテーブル",
              role: isReport
                ? "数値を入れるだけで週次・月次の見た目まで自動更新"
                : "別シートの数字をコピペなしで自動集約",
            },
            {
              tool:
                input.techComfort === "ai_assisted"
                  ? "Gemini / AIに書かせる関数・GAS断片"
                  : "更新手順チェックリスト（3行）",
              role:
                input.techComfort === "ai_assisted"
                  ? "複雑な数式や月1回の整形だけAIと一緒に作成"
                  : "本人以外でも5分で同じ集計を回せる手順",
            },
          ];
        },
        roadmap: () => [
          {
            phase: "Step 1",
            title: isVersionConfusion
              ? "「正本ファイル」を1つだけ決めて他を退避する"
              : "元データと集計表のタブを分ける",
            action: isVersionConfusion
              ? `「${pain}」を止めるため、今ある最新ファイルを1つだけ共有フォルダへ置き、古い版は「_archive」フォルダへ移します。`
              : `「${pain}」について、触ってよい「入力タブ」と関数だけが入った「集計タブ」を分け、数式の上書き事故を防ぎます。`,
            estimate: "約30分",
          },
          {
            phase: "Step 2",
            title: isNormalization
              ? "一番直している1列だけプルダウンにする"
              : "一番時間がかかる集計1か所だけ関数化する",
            action: isNormalization
              ? "毎週あとから直している列を1つ選び、入力規則（ドロップダウン）と重複・空欄ハイライトを設定します。"
              : "手作業のコピペ1か所だけをSUMIFS・XLOOKUP・ピボットテーブルに置き換え、合計値の一致を確認します。",
            estimate: "1時間",
          },
          {
            phase: "Step 3",
            title: "実際の数字で1回検証し、不要な列を削る",
            action:
              "過去1か月分のデータで元手集計と数字が一致するか確認し、誰も見ていない列を削ってシンプルに保ちます。",
            estimate: "約20分",
          },
        ],
        keepManual: () =>
          "金額・請求・評価などミスが許されない数字の最終チェックと、例外的なデータの意味判断は必ず人が確認します。",
        firstStep: () =>
          isVersionConfusion
            ? "今日15分で、使っているフォルダ内に『_archive（過去版）』を1つ作り、今使う最新ファイル以外を移動してURLを関係者に1行共有しましょう。"
            : isNormalization
              ? "今日15分で、直近の表から『同じ意味なのに書き方がバラバラな列』を1つだけ見つけ、候補をリスト化してプルダウンに切り替えましょう。"
              : "今日15分で、今の集計作業の元シート名・使う列・貼る先の3点をメモし、どの1か所を関数にできるかだけ決めましょう。",
        starterPrompt: () =>
          `現状の道具: ${AUTOMATION_TOOL_LABELS[input.currentTool]} / 規模: ${AUTOMATION_SCALE_LABELS[input.teamScale]}\n困りごと: ${pain}\n\nシート構成（例: A列=日付, B列=種別, C列=金額）を変えずにできる、数式（XLOOKUP/SUMIFS/QUERY等）または入力規則の具体案と、検算チェック手順を教えてください。`,
      };
    }

    case "event_ops": {
      const isResultFlash =
        input.painPoint.includes("結果") ||
        input.painPoint.includes("速報") ||
        input.painPoint.includes("記録");
      const isThanksFollowup =
        input.painPoint.includes("お礼") || input.painPoint.includes("終了後");
      return {
        headline: () =>
          isResultFlash
            ? `イベント運営は「入力1回→表示シート自動反映」で速報の手間を減らす（${scaleTag}）`
            : isThanksFollowup
              ? `イベント運営は「申込データ再利用＋お礼下書き」で終了後作業を15分化する（${scaleTag}）`
              : `イベント運営は「当日迷わない1枚進行表」と既存受付の連携から始める（${scaleTag}・${budgetTag}）`,
        stack: () => {
          if (input.techComfort === "developer") {
            return [
              {
                tool: hasForms
                  ? "既存Googleフォーム + スプレッドシート（マスタ）"
                  : "Googleフォーム + スプレッドシート（受付DB）",
                role: "申込・変更・出欠を1つの正本テーブルで管理",
              },
              {
                tool: "Cloudflare Workers / 静的HTML（閲覧専用画面）",
                role: isResultFlash
                  ? "入力シートの速報結果をスマホ見やすいWeb画面へ反映"
                  : "最新の進行表・係分担をURL1本で共有",
              },
              {
                tool: "Google Apps Script（一斉下書き生成）",
                role: "終了後のお礼・集計メールの下書きを自動作成",
              },
            ];
          }
          return [
            {
              tool: hasForms
                ? "既存Googleフォーム（受付・変更専用）"
                : "Googleフォーム（申込＋当日の記録用）",
              role: isResultFlash
                ? "現場スタッフがスマホから結果を送るとシートへ即反映"
                : "電話や個別チャットの申込を1か所に集約",
            },
            {
              tool: "Googleスプレッドシート（公開用ビュー1枚）",
              role: "見やすい閲覧専用リンクを関係者へ配り、二重配信を解消",
            },
            {
              tool: isThanksFollowup
                ? "Gmail下書きテンプレート + AI要約"
                : "共有メモ / 当日変更連絡フォーマット（1枚）",
              role: isThanksFollowup
                ? "集計メモからお礼メールと次回改善案の下書きを作成"
                : "変更時刻・対象・更新先URLの3項目だけで連絡を統一",
            },
          ];
        },
        roadmap: () => [
          {
            phase: "Step 1",
            title: "受付・変更・速報の「正本URL」を1つに決める",
            action: `「${pain}」について、関係者が迷わず開く閲覧用シートまたは進行表のURLを1つに固定します。`,
            estimate: "約30分",
          },
          {
            phase: "Step 2",
            title: "当日の1往復だけ手入力を減らす",
            action: isResultFlash
              ? "結果入力タブと表示用タブを分け、スマホ入力1回で順位・速報一覧が更新される形にします。"
              : "申込データをそのまま名簿・受付チェック・お礼連絡リストに使い回せる1列設計に整えます。",
            estimate: "1〜2時間",
          },
          {
            phase: "Step 3",
            title: "本番前に係1〜2人で模擬リハーサルする",
            action:
              "全員に説明スライドを配らず、主要係1〜2人と5分だけテスト入力して詰まった箇所を削ります。",
            estimate: "約20分",
          },
        ],
        keepManual: () =>
          "急な安全判断・天候中止の決定・参加者への個別の謝罪やお詫び連絡は、自動配信にせず必ず運営責任者が判断して送信します。",
        firstStep: () =>
          "今日15分で、次回イベントで『当日いちばん問い合わせが多い情報』を3つ書き出し、1枚の閲覧用シートの見出しに置いてみましょう。",
        starterPrompt: () =>
          `規模: ${AUTOMATION_SCALE_LABELS[input.teamScale]} / 現状: ${AUTOMATION_TOOL_LABELS[input.currentTool]}\n困りごと: ${pain}\n\n当日の係がスマホだけで迷わず回せるよう、「受付→当日運用→終了後」で自動化する1か所と手で残す判断、最小のシート列構成を提案してください。`,
      };
    }

    case "content_docs": {
      const isMinutes =
        input.painPoint.includes("議事録") ||
        input.painPoint.includes("お知らせ");
      const isRepurpose =
        input.painPoint.includes("SNS") ||
        input.painPoint.includes("書き直し") ||
        input.painPoint.includes("ブログ");
      const isPdfOrNotes =
        input.painPoint.includes("PDF") ||
        input.painPoint.includes("要点") ||
        input.painPoint.includes("散らば");
      return {
        headline: () =>
          isPdfOrNotes
            ? `資料作成は「資料を1フォルダへ集約＋AIで要点抽出」で探し直しを消す（${scaleTag}）`
            : isRepurpose
              ? `情報発信は「元のメモ1本からAIで各媒体へ展開」して書き直し時間を削る（${scaleTag}・${budgetTag}）`
              : `資料作成は「箇条書きメモ→定型テンプレ＋AI下書き」でゼロ書きを卒業する（${scaleTag}・${budgetTag}）`,
        stack: () => [
          {
            tool: isPdfOrNotes
              ? "NotebookLM または Googleドライブ（過去資料フォルダ）"
              : "Googleドキュメント / Notion（下書きテンプレ1枚）",
            role: isPdfOrNotes
              ? "過去のお知らせやPDFをまとめて入れ、出典付きで要点検索"
              : "結論・日時・次の行動など毎回同じ枠だけを固定",
          },
          {
            tool:
              input.budgetPolicy === "free_first"
                ? "Gemini / ChatGPT（無料枠で使える定型プロンプト）"
                : "Gemini / ChatGPT（履歴・カスタム指示で口調統一）",
            role: isRepurpose
              ? "元メモ1本をSNS用・ブログ用・配布文へ一括下書き変換"
              : "箇条書きや文字起こしから議事録・案内文のたたき台を作成",
          },
          {
            tool: "事実確認チェックリスト（日時・金額・名前・出典）",
            role: "AIの下書きを出す前に30秒で誤りを防ぐ最後の関門",
          },
        ],
        roadmap: () => [
          {
            phase: "Step 1",
            title: isMinutes
              ? "よく使う文書の「見出し型」を1つ固定する"
              : "元データ（過去例・箇条書き）を1か所にまとめる",
            action: `「${pain}」に向けて、よかった過去文を2〜3本集め、毎回使う見出し・長さ・トーンを3行で書き出します。`,
            estimate: "約20分",
          },
          {
            phase: "Step 2",
            title: "下書き生成プロンプトを1本だけ保存する",
            action:
              "箇条書きを入れるだけで7割の下書きが出る定型プロンプトを作り、メモ帳やスニペットにピン留めします。",
            estimate: "約30分",
          },
          {
            phase: "Step 3",
            title: "公開前チェックを通して1回実戦運用する",
            action:
              "事実関係・日付・出典・相手の温度感だけ人が確認して仕上げ、削りたい表現をプロンプトに1行戻します。",
            estimate: "約15分",
          },
        ],
        keepManual: () =>
          "事実関係・数字・出典の確認、個人情報が含まれていないかのチェック、そして対外的な謝罪・お断りなど温度が乗る最終文面は必ず人が確認します。",
        firstStep: () =>
          "今日15分で、過去に使って評判がよかったお知らせや資料を1本選び、下の依頼メモにそのまま貼ってAIでたたき台を1回作ってみましょう。",
        starterPrompt: () =>
          `目的: ${pain}\n条件: 中学生にも伝わる平易な日本語、断定や押し付けを避ける落ち着いた丁寧語。\n\n以下の箇条書きから、(1) 件名案2つ、(2) そのまま送れる本文たたき台、(3) 人が公開前に最終確認すべき事実・数字のチェック項目を出してください。\n---\n[ここに箇条書きメモを貼る]`,
      };
    }

    case "dev_mcp":
      return {
        headline: () =>
          input.budgetPolicy === "free_first"
            ? `開発・AI連携は「固定費ゼロの最小構成＋自動化1本」から試す（${scaleTag}）`
            : `開発・AI連携は「手作業を3行分解→必要な処理だけ小さく実装」で回す（${scaleTag}・${budgetTag}）`,
        stack: () => [
          {
            tool:
              input.techComfort === "no_code"
                ? "Googleスプレッドシート + Apps Script / 既存AI連携"
                : "Cloudflare Workers + Hono（または軽量CLIスクリプト）",
            role: "毎月の固定費とサーバー管理の手間を抑えて動かせる土台",
          },
          {
            tool:
              input.techComfort === "no_code"
                ? "定型ワークフロー＋入力テンプレート"
                : "TypeScript（strict）+ Zod/型ガード検証",
            role: "入力ミス・スキーマ崩れ・セキュリティ事故を事前に防止",
          },
          {
            tool: "AIツール連携（MCP / Structured Output）",
            role: "定型調査・整形・チェックを対話で回し、毎回やる価値を検証",
          },
        ],
        roadmap: () => [
          {
            phase: "Step 1",
            title: "手作業の流れを「入力→変換→出力」3行にする",
            action: `「${pain}」をコード化する前に、そもそも毎回やる価値があるか確認し、流れと境界（認証・個人情報）を3行で書き出します。`,
            estimate: "約20分",
          },
          {
            phase: "Step 2",
            title: "最小1機能だけ作って実データで動かす",
            action:
              "認証や多機能UIから作らず、まず一番時間を食っている変換処理1つだけを動かし、テスト1本とエラー時の安全策を添えます。",
            estimate: "1〜2時間",
          },
          {
            phase: "Step 3",
            title: "1週間回して使われない機能・プロンプトを削る",
            action:
              "説明1分で引き継げる単純さまで削り、ログや出力を見て本当に役立った部分だけ残します。",
            estimate: "運用後15分",
          },
        ],
        keepManual: () =>
          "お金・契約・個人情報・セキュリティ設定が絡む操作、本番データの破壊的変更、事実・出典の最終検証はAI任せにせず必ず人が承認します。",
        firstStep: () =>
          "今日15分で、いま手作業している手順を「入力 → 変換 → 出力 → 人間が確認する境界」の4行メモに書き出し、最初の1関数だけ試作してみましょう。",
        starterPrompt: () =>
          `課題: ${pain}\n技術スタイル: ${AUTOMATION_COMFORT_LABELS[input.techComfort]} / 予算: ${AUTOMATION_BUDGET_LABELS[input.budgetPolicy]}\n\n固定費を抑えた最小構成で、(1) やらなくていいこと（引き算）、(2) 推奨構成と理由、(3) セキュリティ・失敗時の最低限チェック、(4) 最初15分で動かせる最小コードを整理してください。`,
      };
  }
}

function buildIntentTemplateOverride(
  input: AutomationEngineerRequest,
): DomainBlueprintTemplate | null {
  const pain = resolvePainSnippet(input.painPoint);
  const scaleTag = getScaleLabel(input.teamScale);
  const budgetTag = getBudgetNote(input.budgetPolicy);

  switch (input.intent) {
    case "blueprint":
      return {
        headline: () =>
          `「${pain}」は最小1機能に絞り、固定費を抑えた土台から設計する（${scaleTag}・${budgetTag}）`,
        stack: () => [
          {
            tool:
              input.techComfort === "no_code"
                ? "Googleフォーム / Notion / スプレッドシート"
                : "静的HTML / Vite + Cloudflare Pages（無料枠）",
            role: "まずは公開・運用できる一番軽い土台",
          },
          {
            tool: "1ページ構成メモ（目的・入力・出力・やらないこと）",
            role: "作りながら機能が増えすぎるのを防ぐ設計図",
          },
          {
            tool: "AIに貼って細部を詰めるレビュー用プロンプト",
            role: "作る前に抜け漏れや無駄な複雑さをチェックする補助",
          },
        ],
        roadmap: () => [
          {
            phase: "Step 1",
            title: "「今回は作らないこと」を3つ決める",
            action: `「${pain}」の要素を書き出し、ログイン・決済・管理画面など最初は不要なものを削って1機能に絞ります。`,
            estimate: "約15分",
          },
          {
            phase: "Step 2",
            title: "画面とデータの流れを3行にする",
            action:
              "「誰が見る/入れる → 何が起きる → 何が残る」の3行メモに落とし、必要な道具を2つ以内に決めます。",
            estimate: "約30分",
          },
          {
            phase: "Step 3",
            title: "AIや紙で最小版を試してズレを直す",
            action:
              "最初から完璧に作り込まず、ダミー内容で1回通してみて分かりにくい箇所だけ削ります。",
            estimate: "約20分",
          },
        ],
        keepManual: () =>
          "個人情報・決済・法的表示・公開可否の最終判断はAI任せにせず、必ず人が確認します。",
        firstStep: () =>
          "今日15分で、「①誰向け ②1つだけのゴール ③今回は作らないこと3つ」を箇条書きにしてみましょう。",
        starterPrompt: () =>
          `作りたいもの: ${pain}\n対象: ${AUTOMATION_SCALE_LABELS[input.teamScale]} / 技術スタイル: ${AUTOMATION_COMFORT_LABELS[input.techComfort]} / 予算: ${AUTOMATION_BUDGET_LABELS[input.budgetPolicy]}\n\n直接コードを書く前に、(1) 最小1機能（MVP）の範囲、(2) 今回は作らないこと3つ、(3) 最小の画面/データ流れ（3行）、(4) 無料枠で使える道具候補を設計メモとして整理してください。`,
      };

    case "prompt":
      return {
        headline: () =>
          `「${pain}」が毎回ブレないよう、役割・制約・出力型を固定した完成プロンプトにする（${budgetTag}）`,
        stack: () => [
          {
            tool: "固定テンプレート（目的 / 前提 / 禁止事項 / 出力形式）",
            role: "毎回ゼロから説明し直す手間と出力ブレをなくす枠組み",
          },
          {
            tool: "スニペット保存（メモ帳・辞書登録・Notion等）",
            role: "1タップで呼び出して使えるようにする置き場所",
          },
          {
            tool: "出力後30秒チェック（事実・数字・口調・個人情報）",
            role: "AIのもっともらしい誤りをそのまま出さない最後の関門",
          },
        ],
        roadmap: () => [
          {
            phase: "Step 1",
            title: "下の完成プロンプトをそのまま1回試す",
            action: `「${pain}」に合わせて、下の【入力】欄に実際のメモを貼って出力を見ます。`,
            estimate: "約5分",
          },
          {
            phase: "Step 2",
            title: "ズレた点だけ「禁止事項」に1行足す",
            action:
              "長すぎる・硬すぎる・勝手な推測が混ざるなど、気になった点を1行だけ制約として追記します。",
            estimate: "約10分",
          },
          {
            phase: "Step 3",
            title: "よく使う形でピン留めして使い回す",
            action:
              "納得できる出力が出た版を1か所に保存し、次回からは【入力】だけを差し替えて使います。",
            estimate: "約5分",
          },
        ],
        keepManual: () =>
          "固有名詞・日付・数字・出典の事実確認、および個人情報・機密データが含まれていないかのチェックは必ず人が行います。",
        firstStep: () =>
          "今日5分で、下の「そのまま試せる依頼メモ」をコピーして、直近の箇条書きを1件入れて試してみましょう。",
        starterPrompt: () =>
          `# 役割\nあなたは、専門用語を使わず要点を簡潔にまとめる実務アシスタントです。\n\n# 目的\n${pain}\n\n# 制約\n- 推測で事実・数字・固有名詞を補わない（不明な点は「要確認」と書く）\n- 結論を先に書き、箇条書きで短く整理する\n- 押し付けない落ち着いた丁寧語にする\n\n# 出力形式\n1. 要点・たたき台（そのまま使える文面）\n2. 抜け漏れ・確認すべき項目（3点以内）\n\n# 入力\n[ここに元のメモや条件を貼る]`,
      };

    case "idea":
      return {
        headline: () =>
          `「${pain}」は抱え込まず、『まず削るもの／今日15分で試す1つ』に絞る（${scaleTag}）`,
        stack: () => [
          {
            tool: "優先順位マトリクス（手間が減る × すぐ試せる）",
            role: "アイデアを感覚ではなく2軸でシンプルに仕分ける基準",
          },
          {
            tool: "15分プロトタイプメモ（紙1枚 / ドキュメント1枚）",
            role: "作り始める前に需要や自分の手応えを確かめる最小実験",
          },
          {
            tool: "やらないことリスト（いったん保留フォルダ）",
            role: "良いアイデアを捨てずに今は横に置いて集中を守る置き場",
          },
        ],
        roadmap: () => [
          {
            phase: "Step 1",
            title: "頭の中の案を全部書き出し、3つだけ選ぶ",
            action: `「${pain}」に関わる案を箇条書きにし、「今いちばん早く結果が分かる3つ」だけ残します。`,
            estimate: "約10分",
          },
          {
            phase: "Step 2",
            title: "1つだけに絞り「試す基準」を1行決める",
            action:
              "「これが出たらOK」「合わなければ次へ」という軽い判断ラインを1行で決めます。",
            estimate: "約10分",
          },
          {
            phase: "Step 3",
            title: "15分だけ触って、続けるか削るか決める",
            action:
              "完成を目指さず15分だけ試作・メモ化し、手応えがあったものだけを次の設計図へ進めます。",
            estimate: "約15分",
          },
        ],
        keepManual: () =>
          "「自分がワクワクして続けられるか」「本当に今やる必要があるか」の価値判断はAIに決めさせず自分で選びます。",
        firstStep: () =>
          "今日15分で、いま気になっている案を3つだけ書き出し、「一番ラクに今日試せる1つ」に丸をつけてみましょう。",
        starterPrompt: () =>
          `状況: ${pain}\n規模: ${AUTOMATION_SCALE_LABELS[input.teamScale]} / 予算: ${AUTOMATION_BUDGET_LABELS[input.budgetPolicy]}\n\n以下のアイデアを、(1) 今すぐ15分で試すべき1つ、(2) いったん保留にするもの、(3) 試すときに確認すべき1つの問い、の3点に絞って整理してください。\n---\n[ここに気になっている案を箇条書き]`,
      };

    default:
      return null;
  }
}

export function buildRuleBasedAutomationBlueprint(
  input: AutomationEngineerRequest,
): AutomationBlueprint {
  const template =
    buildIntentTemplateOverride(input) ?? buildDomainBlueprintTemplate(input);
  const recommendedStack = template.stack(input);

  const domainPitfall = (() => {
    switch (input.domain) {
      case "roster_comms":
        return "連絡手段がLINE・口頭・メールと増えるほど確認漏れが復活します。窓口は必ず1つに絞ってください。";
      case "spreadsheet_ops":
        return "元データと数式を同じタブで触ると、上書きやリンク切れが起きます。入力タブと集計タブを分けるだけで大半防げます。";
      case "event_ops":
        return "当日初めて使う仕組みは現場で止まります。本番前に主要係1〜2人と5分だけテスト入力して詰まる所を削りましょう。";
      case "content_docs":
        return "AIの下書きを無確認で出すと日付・数字・固有名詞の誤りが混ざります。公開前30秒の事実確認チェックは必ず残してください。";
      case "dev_mcp":
        return "機能やプロンプトを盛るほど保守が重くなります。『説明1分で引き継げる単純さ』を合格基準にして削り続けましょう。";
    }
  })();

  const pitfalls =
    input.teamScale === "organization"
      ? `失敗・放置されやすいのは『新ツールを増やす』『ブラックボックス化』『入力手間が増える』の3つです。${domainPitfall}`
      : `いきなり全自動化すると例外対応だけで疲れます。まず定型8割を1〜2人で回しましょう。${domainPitfall}`;

  const frequencyNote =
    input.frequency === "monthly" || input.frequency === "event_irregular"
      ? "頻度が低め（月1回・不定期）なので、凝った自動化より『チェックリスト＋テンプレ1枚』で引き算するほうが管理コストが低く長続きします。"
      : input.frequency === "daily"
        ? "毎日の作業なので、1回あたり1〜2分でも削ると年間で大きな余白になります。ここだけ小さく自動化する価値が高いです。"
        : "";

  const riskGuard =
    input.dataRisk === "pii_money"
      ? "【重要・個人情報/お金を含むため】自動送信・自動削除・AIへの生データ投入はせず、入力の暗号化・アクセス権絞り込みと人間による最終承認を必ず残します。"
      : input.dataRisk === "external_comms"
        ? "【社外・保護者連絡を含むため】下書き生成までを自動化し、謝罪・お断り・温度感が乗る最終送信は必ず人が確認します。"
        : "";

  const keepManual = riskGuard
    ? `${riskGuard} ${template.keepManual(input)}`
    : template.keepManual(input);

  const noteLine =
    input.note.length > 0
      ? `「${input.note}」という制約も踏まえて整理しています。`
      : "ツール選びより、運用が続くシンプルさと引き算を最優先にしています。";

  return {
    headline: template.headline(input),
    recommendedStack,
    roadmap: template.roadmap(input),
    keepManual,
    pitfalls,
    firstStep: template.firstStep(input),
    starterPrompt: template.starterPrompt(input),
    engineerAdvice: `${frequencyNote ? `${frequencyNote}` : ""}${noteLine}豪華なシステムを作るより「明日からの手作業が1つ減った」を最速で作るほうが大事かなと思っています。やってみてズレたら、また一緒に調整しましょう。`,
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
    ...(blueprint.keepManual
      ? ["", "■ 今回は自動化しない・手で残す所", blueprint.keepManual]
      : []),
    "",
    "■ 現場でつまずきやすい注意点",
    blueprint.pitfalls,
    "",
    "■ 今日15分で試せる最初の一歩",
    blueprint.firstStep,
    ...(blueprint.starterPrompt
      ? ["", "■ そのまま試せる依頼メモ（コピペ用）", blueprint.starterPrompt]
      : []),
    "",
    "■ たっちゃんの一言",
    blueprint.engineerAdvice,
  ];
  return lines.join("\n");
}
