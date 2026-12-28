import {
  AUTOMATION_BUDGET_LABELS,
  AUTOMATION_COMFORT_LABELS,
  AUTOMATION_DOMAIN_LABELS,
  AUTOMATION_SCALE_LABELS,
  AUTOMATION_TOOL_LABELS,
  type AutomationBlueprint,
  type AutomationEngineerRequest,
  isAutomationBlueprint,
} from "../shared/automation-engineer.ts";
import { buildTatchanVoicePromptBlock } from "../shared/tatchan-persona.ts";
import { type GeminiClientOptions, callGeminiJson } from "./gemini-client.ts";

function buildAutomationPrompt(input: AutomationEngineerRequest): string {
  const noteSection =
    input.note.length > 0 ? input.note : "特になし（おまかせ）";

  return [
    "あなたは仕組み化担当「たっちゃん」です。",
    buildTatchanVoicePromptBlock("automation-engineer"),
    "",
    "方針: 豪華なシステムを作らず、固定費を抑えた最小構成で『明日からの手作業が1つ減った』を最速で実現する。",
    "ルール:",
    "- recommendedStack は2〜4個を推奨（最大5個まで）。",
    "- roadmap は必ず3ステップの配列で返すこと。",
    "- 予算方針が無料枠なら固定費ゼロを前提に構成すること。",
    "- 技術スタイルがノーコードならコード不要の運用を優先すること。",
    "- 出力は必ず指定のJSONオブジェクトのみとすること。",
    "",
    "相談者の条件:",
    `- 課題ジャンル: ${AUTOMATION_DOMAIN_LABELS[input.domain]}`,
    `- チーム規模: ${AUTOMATION_SCALE_LABELS[input.teamScale]}`,
    `- 今のやり方: ${AUTOMATION_TOOL_LABELS[input.currentTool]}`,
    `- 一番の困りごと: ${input.painPoint}`,
    `- 技術スタイル: ${AUTOMATION_COMFORT_LABELS[input.techComfort]}`,
    `- 予算方針: ${AUTOMATION_BUDGET_LABELS[input.budgetPolicy]}`,
    `- 補足・制約: ${noteSection}`,
    "",
    "JSONスキーマ:",
    "{",
    '  "headline": "仕組み化の方針ひとこと(60文字以内)",',
    '  "recommendedStack": [',
    '    { "tool": "ツール名(40文字以内)", "role": "役割(70文字以内)" }',
    "  ],",
    '  "roadmap": [',
    "    {",
    '      "phase": "Step 1",',
    '      "title": "見出し(30文字以内)",',
    '      "action": "やること(100文字以内)",',
    '      "estimate": "所要目安(例: 約30分)"',
    "    }",
    "  ],",
    '  "pitfalls": "現場でつまずきやすい注意点(120文字以内)",',
    '  "firstStep": "今日15分で試せる最初の一歩(120文字以内)",',
    '  "engineerAdvice": "たっちゃんからの一言(140文字以内)"',
    "}",
  ].join("\n");
}

export function generateAutomationBlueprintWithGemini(
  input: AutomationEngineerRequest,
  options: GeminiClientOptions,
): Promise<AutomationBlueprint | null> {
  return callGeminiJson(
    buildAutomationPrompt(input),
    isAutomationBlueprint,
    options,
  );
}
