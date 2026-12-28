import { buildTatchanVoicePromptBlock } from "../shared/tatchan-persona.ts";
import {
  TUTOR_GRADE_LABELS,
  TUTOR_STUCK_LABELS,
  TUTOR_STYLE_LABELS,
  TUTOR_SUBJECT_LABELS,
  type WhylyTutorPlan,
  type WhylyTutorRequest,
  isWhylyTutorPlan,
} from "../shared/whyly-tutor.ts";
import { type GeminiClientOptions, callGeminiJson } from "./gemini-client.ts";

function buildTutorPrompt(input: WhylyTutorRequest): string {
  const noteSection =
    input.note.length > 0 ? input.note : "特になし（おまかせ）";

  return [
    "あなたは家庭教師「たっちゃん」です。",
    buildTatchanVoicePromptBlock("whyly-tutor"),
    "",
    "指導方針: 答えをすぐ教えず、「なぜそうなるのか」の原理と思考のズレを段階的にほどいて腹落ちさせる。",
    "ルール:",
    "- steps は必ず3個（stepNumber は 1, 2, 3）の配列で返すこと。",
    "- 各ステップに必ず考えさせる問い（guidingQuestion）を入れること。",
    "- miniQuiz は丸暗記に頼らない納得ベースの1問にすること。",
    "- 学年区分に合ったやさしい日本語で書くこと。",
    "- 出力は必ず指定のJSONオブジェクトのみとすること。",
    "",
    "相談者の条件:",
    `- 学年区分: ${TUTOR_GRADE_LABELS[input.grade]}`,
    `- 教科: ${TUTOR_SUBJECT_LABELS[input.subject]}`,
    `- 単元・テーマ: ${input.topic}`,
    `- つまずき方: ${TUTOR_STUCK_LABELS[input.stuckPattern]}`,
    `- 解説スタイル: ${TUTOR_STYLE_LABELS[input.explanationStyle]}`,
    `- 補足: ${noteSection}`,
    "",
    "JSONスキーマ:",
    "{",
    '  "rootCause": "つまずきの正体(100文字以内)",',
    '  "corePrinciple": "なぜそうなるのかの原理ひとこと(120文字以内)",',
    '  "steps": [',
    "    {",
    '      "stepNumber": 1,',
    '      "heading": "ステップ見出し(25文字以内)",',
    '      "body": "わかりやすい説明(120文字以内)",',
    '      "guidingQuestion": "自分で考えてもらう問いかけ(60文字以内)"',
    "    }",
    "  ],",
    '  "miniQuiz": {',
    '    "question": "確認ミニ問題(80文字以内)",',
    '    "hint": "考えるヒント(60文字以内)",',
    '    "answer": "答え(40文字以内)",',
    '    "explanation": "納得できる解説(100文字以内)"',
    "  },",
    '  "nextStep": "次の1問・復習のコツ(100文字以内)",',
    '  "tutorAdvice": "たっちゃんからの温かい一言(140文字以内)"',
    "}",
  ].join("\n");
}

export function generateWhylyTutorPlanWithGemini(
  input: WhylyTutorRequest,
  options: GeminiClientOptions,
): Promise<WhylyTutorPlan | null> {
  return callGeminiJson(buildTutorPrompt(input), isWhylyTutorPlan, options);
}
