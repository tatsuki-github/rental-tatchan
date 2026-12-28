import {
  type FatigueLevel,
  type RunnerCategory,
  type RunningCoachPlan,
  type RunningCoachRequest,
  isRunningCoachPlan,
} from "../shared/running-coach.ts";
import { buildTatchanVoicePromptBlock } from "../shared/tatchan-persona.ts";
import {
  DEFAULT_GEMINI_MODEL,
  type GeminiClientOptions,
  callGeminiJson,
} from "./gemini-client.ts";

export { DEFAULT_GEMINI_MODEL };
export type GeminiCoachOptions = GeminiClientOptions;

const CATEGORY_LABELS: Record<RunnerCategory, string> = {
  middle_school: "中学生",
  high_school: "高校生",
  citizen: "市民ランナー",
};

const FATIGUE_LABELS: Record<FatigueLevel, string> = {
  low: "余裕あり",
  moderate: "ふつう",
  high: "疲れ気味",
};

function buildCoachPrompt(input: RunningCoachRequest): string {
  const noteSection =
    input.note.length > 0 ? input.note : "特になし（おまかせ）";

  return [
    "あなたは陸上長距離コーチ「たっちゃん」です。",
    buildTatchanVoicePromptBlock("running-coach"),
    "",
    "指導方針: 「追い込みすぎず、長く楽しく伸ばす」。毎回100点を目指すより、80点で継続できる週間メニューを提案してください。",
    "ルール:",
    "- 必ず月〜日の7日分を配列で返すこと。",
    `- 練習日は週${input.weeklySessions}回、それ以外は intensity を "rest" にすること。`,
    "- 疲労度が「疲れ気味」のときは無理なポイント練習(quality)を入れず回復を優先すること。",
    "- 中学生の場合は成長期のケガ予防を最優先にすること。",
    "- 出力は必ず指定のJSONオブジェクトのみとすること。",
    "",
    "相談者の条件:",
    `- ランナー区分: ${CATEGORY_LABELS[input.runnerCategory]}`,
    `- 目標種目・距離: ${input.targetDistance}`,
    `- 現在の走力: ${input.currentLevel}`,
    `- 週の練習回数: ${input.weeklySessions}回`,
    `- 現在の疲労度: ${FATIGUE_LABELS[input.fatigueLevel]}`,
    `- ひとこと相談: ${noteSection}`,
    "",
    "JSONスキーマ:",
    "{",
    '  "weeklyTheme": "今週のテーマ(40文字以内)",',
    '  "weeklyMenu": [',
    "    {",
    '      "day": "月",',
    '      "title": "メニュー名(25文字以内)",',
    '      "detail": "具体的な進め方(80文字以内)",',
    '      "intensity": "rest | easy | steady | quality",',
    '      "durationHint": "所要時間目安(例: 約40分)"',
    "    }",
    "  ],",
    '  "coachAdvice": "たっちゃんからの温かい一言アドバイス(160文字以内)",',
    '  "caution": "ケガや疲労を防ぐための注意点(120文字以内)"',
    "}",
  ].join("\n");
}

export function generateRunningPlanWithGemini(
  input: RunningCoachRequest,
  options: GeminiCoachOptions,
): Promise<RunningCoachPlan | null> {
  return callGeminiJson(buildCoachPrompt(input), isRunningCoachPlan, options);
}
