import type { AiUsageSummary } from "./billing.ts";
import type { AppliedPrinciple } from "./knowledge-context.ts";
import {
  type CoachGenerationMode,
  type ValidationResult,
  isBoundedNonEmptyString,
  isOneOf,
  isRecord,
} from "./shift-common.ts";

export type StudentGrade = "elementary" | "middle_school" | "high_school";

export type TutorSubject =
  | "math"
  | "english"
  | "science"
  | "social"
  | "japanese";

export type StuckPattern =
  | "formula_meaning"
  | "problem_approach"
  | "word_memorization"
  | "careless_mistake"
  | "from_zero";

export type ExplanationStyle =
  | "gentle_analogy"
  | "step_by_step"
  | "visual_table";

export interface WhylyTutorRequest {
  readonly grade: StudentGrade;
  readonly subject: TutorSubject;
  readonly topic: string;
  readonly stuckPattern: StuckPattern;
  readonly explanationStyle: ExplanationStyle;
  readonly note: string;
}

export interface TutorStep {
  readonly stepNumber: number;
  readonly heading: string;
  readonly body: string;
  readonly guidingQuestion: string;
}

export interface TutorMiniQuiz {
  readonly question: string;
  readonly hint: string;
  readonly answer: string;
  readonly explanation: string;
}

export interface WhylyTutorPlan {
  readonly rootCause: string;
  readonly corePrinciple: string;
  readonly steps: readonly TutorStep[];
  readonly miniQuiz: TutorMiniQuiz;
  readonly nextStep: string;
  readonly tutorAdvice: string;
}

export interface WhylyTutorResponse {
  readonly plan: WhylyTutorPlan;
  readonly mode: CoachGenerationMode;
  readonly generatedAt: string;
  readonly appliedPrinciples?: readonly AppliedPrinciple[];
  readonly quotaExceeded?: boolean;
  readonly aiUsage?: AiUsageSummary;
}

export interface TutorSimplerAdjustment {
  readonly nextRequest: WhylyTutorRequest;
  readonly userLabel: string;
  readonly coachIntro: string;
}

export interface TopicPreset {
  readonly value: string;
  readonly label: string;
}

const VALID_GRADES: readonly StudentGrade[] = [
  "elementary",
  "middle_school",
  "high_school",
];

const VALID_SUBJECTS: readonly TutorSubject[] = [
  "math",
  "english",
  "science",
  "social",
  "japanese",
];

const VALID_STUCK_PATTERNS: readonly StuckPattern[] = [
  "formula_meaning",
  "problem_approach",
  "word_memorization",
  "careless_mistake",
  "from_zero",
];

const VALID_EXPLANATION_STYLES: readonly ExplanationStyle[] = [
  "gentle_analogy",
  "step_by_step",
  "visual_table",
];

export const MAX_TUTOR_TOPIC_LENGTH = 80;
export const MAX_TUTOR_NOTE_LENGTH = 300;

export const DEFAULT_WHYLY_TUTOR_REQUEST: WhylyTutorRequest = {
  grade: "middle_school",
  subject: "math",
  topic: "一次関数のグラフと傾き",
  stuckPattern: "formula_meaning",
  explanationStyle: "step_by_step",
  note: "",
};

export const TUTOR_GRADE_LABELS: Readonly<Record<StudentGrade, string>> = {
  elementary: "小学生",
  middle_school: "中学生",
  high_school: "高校生",
};

export const TUTOR_SUBJECT_LABELS: Readonly<Record<TutorSubject, string>> = {
  math: "数学・算数",
  english: "英語",
  science: "理科",
  social: "社会",
  japanese: "国語",
};

export const TUTOR_STUCK_LABELS: Readonly<Record<StuckPattern, string>> = {
  formula_meaning: "公式やルールの意味がしっくりこない",
  problem_approach: "問題文を読んで最初の一手が出ない",
  word_memorization: "覚えてもすぐ忘れてしまう",
  careless_mistake: "分かっているのにミスが多い",
  from_zero: "そもそも何から見直せばいいか分からない",
};

export const TUTOR_STYLE_LABELS: Readonly<Record<ExplanationStyle, string>> = {
  gentle_analogy: "たとえ話でやさしく",
  step_by_step: "1ステップずつ順番に",
  visual_table: "図や整理のコツで",
};

const TOPIC_PRESET_MAP: Readonly<
  Record<StudentGrade, Readonly<Record<TutorSubject, readonly string[]>>>
> = {
  elementary: {
    math: [
      "分数のかけ算・わり算",
      "割合・百分率",
      "速さ・時間・道のり",
      "図形の面積",
    ],
    english: [
      "アルファベットと基本の単語",
      "be動詞の文",
      "自己紹介の言い方",
      "疑問文の作り方",
    ],
    science: [
      "てこのはたらき",
      "電気と豆電球",
      "水の変化と天気",
      "植物の育ち方",
    ],
    social: [
      "都道府県と地域の特徴",
      "歴史の時代の流れ",
      "日本の産業と貿易",
      "地図の読み取り",
    ],
    japanese: [
      "物語の気持ちの読み取り",
      "説明文の要旨まとめ",
      "主語と述語・修飾語",
      "漢字の覚え方",
    ],
  },
  middle_school: {
    math: [
      "一次関数のグラフと傾き",
      "連立方程式の文章題",
      "図形の証明",
      "確率・場合の数",
    ],
    english: [
      "be動詞と一般動詞の区別",
      "不定詞と動名詞",
      "過去形・現在完了",
      "長文の読み方",
    ],
    science: [
      "オームの法則・回路",
      "化学反応式と質量",
      "運動とエネルギー",
      "天気図と前線",
    ],
    social: [
      "歴史の出来事の因果関係",
      "地理の気候・グラフ読み",
      "公民の三権分立",
      "需要と供給のしくみ",
    ],
    japanese: [
      "論説文の根拠の探し方",
      "古文の主語の見分け方",
      "物語文の記述問題",
      "文法（品詞・活用）",
    ],
  },
  high_school: {
    math: [
      "二次関数と最大・最小",
      "三角比・三角関数",
      "微分・積分の意味",
      "確率・数列",
    ],
    english: [
      "関係代名詞と関係副詞",
      "仮定法のニュアンス",
      "分詞構文の読み方",
      "長文パラグラフ読解",
    ],
    science: [
      "力学（運動方程式）",
      "モル計算・化学基礎",
      "電池と電気分解",
      "遺伝とDNA",
    ],
    social: [
      "世界史・日本史のタテとヨコ",
      "現代社会の経済指標",
      "地理の統計分析",
      "政治制度の比較",
    ],
    japanese: [
      "現代文の対比構造",
      "古文助動詞の意味判別",
      "漢文の句形",
      "小論文の構成づくり",
    ],
  },
};

const FALLBACK_TOPIC_PRESET: TopicPreset = {
  value: "どこからつまずいているか全体から整理したい",
  label: "まだ分からない・全体から整理",
};

export function buildTutorTopicPresets(
  grade: StudentGrade,
  subject: TutorSubject,
): readonly TopicPreset[] {
  return [
    ...TOPIC_PRESET_MAP[grade][subject].map((topic) => ({
      value: topic,
      label: topic,
    })),
    FALLBACK_TOPIC_PRESET,
  ];
}

export function validateWhylyTutorRequest(
  raw: unknown,
): ValidationResult<WhylyTutorRequest> {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["リクエスト形式が正しくありません。"] };
  }

  const errors: string[] = [];

  if (!isOneOf(raw.grade, VALID_GRADES)) {
    errors.push("学年区分を正しく選択してください。");
  }

  if (!isOneOf(raw.subject, VALID_SUBJECTS)) {
    errors.push("教科を正しく選択してください。");
  }

  const topic = typeof raw.topic === "string" ? raw.topic.trim() : "";
  if (topic.length === 0) {
    errors.push("質問したい単元・テーマを入力してください。");
  } else if (topic.length > MAX_TUTOR_TOPIC_LENGTH) {
    errors.push(
      `単元・テーマは${MAX_TUTOR_TOPIC_LENGTH}文字以内で入力してください。`,
    );
  }

  if (!isOneOf(raw.stuckPattern, VALID_STUCK_PATTERNS)) {
    errors.push("つまずき方を正しく選択してください。");
  }

  if (!isOneOf(raw.explanationStyle, VALID_EXPLANATION_STYLES)) {
    errors.push("解説スタイルを正しく選択してください。");
  }

  let note = "";
  if (raw.note !== undefined) {
    if (typeof raw.note !== "string") {
      errors.push("ひとこと相談は文字列で入力してください。");
    } else {
      note = raw.note.trim();
      if (note.length > MAX_TUTOR_NOTE_LENGTH) {
        errors.push(
          `ひとこと相談は${MAX_TUTOR_NOTE_LENGTH}文字以内で入力してください。`,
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
      grade: raw.grade as StudentGrade,
      subject: raw.subject as TutorSubject,
      topic,
      stuckPattern: raw.stuckPattern as StuckPattern,
      explanationStyle: raw.explanationStyle as ExplanationStyle,
      note,
    },
  };
}

export function isWhylyTutorPlan(value: unknown): value is WhylyTutorPlan {
  if (!isRecord(value)) {
    return false;
  }

  if (
    !isBoundedNonEmptyString(value.rootCause, 1000) ||
    !isBoundedNonEmptyString(value.corePrinciple, 1000) ||
    !isBoundedNonEmptyString(value.nextStep, 1000) ||
    !isBoundedNonEmptyString(value.tutorAdvice, 2000) ||
    !Array.isArray(value.steps) ||
    value.steps.length !== 3 ||
    !isRecord(value.miniQuiz)
  ) {
    return false;
  }

  const stepsValid = value.steps.every(
    (item, index) =>
      isRecord(item) &&
      item.stepNumber === index + 1 &&
      isBoundedNonEmptyString(item.heading, 200) &&
      isBoundedNonEmptyString(item.body, 1500) &&
      isBoundedNonEmptyString(item.guidingQuestion, 500),
  );

  const quiz = value.miniQuiz;
  const quizValid =
    isBoundedNonEmptyString(quiz.question, 1000) &&
    isBoundedNonEmptyString(quiz.hint, 1000) &&
    isBoundedNonEmptyString(quiz.answer, 500) &&
    isBoundedNonEmptyString(quiz.explanation, 1500);

  return stepsValid && quizValid;
}

function getCorePrincipleBySubject(
  subject: TutorSubject,
  topic: string,
): {
  readonly principle: string;
  readonly analogyTip: string;
  readonly miniQuiz: TutorMiniQuiz;
} {
  switch (subject) {
    case "math":
      return {
        principle: `「${topic}」は公式の丸暗記ではなく、『何が変わると何がどれだけ変わるか（関係）』を言葉にできると一気に楽になります。`,
        analogyTip:
          "数式をいきなり解かず、たとえば『おこづかいが毎日同じ額ずつ増える』のような生活の変化に置き換えてみましょう。",
        miniQuiz: {
          question:
            "1つ100円のりんごをx個買い、50円の袋に入れるときの合計金額yを式にするとどうなる？",
          hint: "変わらない最初の金額と、個数ごとに増える金額を分けて考えよう。",
          answer: "y = 100x + 50",
          explanation:
            "袋代50円は固定（切片）、1個増えるごとに100円増えるのが変化の割合（傾き）です。意味を言葉で置けば式が自然に立ちます。",
        },
      };
    case "english":
      return {
        principle: `「${topic}」は日本語に訳す順番を暗記するより、『誰が・何をする（状態）』の骨格を先につかむのが原理です。`,
        analogyTip:
          "英文は『結論のミニ写真』を最初にポンと見せて、あとから場所や時間などの説明シールを足していくイメージです。",
        miniQuiz: {
          question:
            "「私は毎朝走る」と「私は今走っている」で、動詞の形はどう使い分ける？",
          hint: "『いつもの習慣』か『まさに今起きている瞬間』かの違いに注目しよう。",
          answer: "習慣は現在形（run）、今は進行形（am running）",
          explanation:
            "英語は時間を『点』で見ているか『習慣の繰り返し』で見ているかで動詞の形が変わります。",
        },
      };
    case "science":
      return {
        principle: `「${topic}」は用語を単体で覚えるのではなく、『原因 → 現象 → 結果』の因果1本線でつなぐと忘れにくくなります。`,
        analogyTip:
          "たとえば電気は『水道ホースの水圧（電圧）・水の流れ（電流）・細さ（抵抗）』に置き換えると感覚でつかめます。",
        miniQuiz: {
          question:
            "同じ電圧で抵抗を2倍に大きくしたら、流れる電流は増える？減る？",
          hint: "ホースをギュッと細くしたら、水の流れやすさはどうなるかイメージしてみよう。",
          answer: "減る（半分になる）",
          explanation:
            "流れにくさ（抵抗）が2倍になれば、同じ押し出し力（電圧）では流れ（電流）は半分になります。",
        },
      };
    case "social":
      return {
        principle: `「${topic}」は年号や用語の点ではなく、『なぜそのルールや出来事が起きたのか（背景と目的）』でつなぐのが近道です。`,
        analogyTip:
          "『当時の人たちがどんな困りごとを解決したくてそうしたか』と物語のように1行で言い換えてみましょう。",
        miniQuiz: {
          question:
            "歴史や制度のノートで『出来事』と一緒に必ずメモしておくと強い1行は何？",
          hint: "テストでよく問われるのは『いつ』だけでなく『どうして』と『そのあと』だよ。",
          answer: "『前の困りごと（原因）』と『結果どう変わったか』",
          explanation:
            "単発の暗記より因果セットで覚えると、記述問題や並べ替え問題にもそのまま対応できます。",
        },
      };
    case "japanese":
      return {
        principle: `「${topic}」は感覚で読むのではなく、『筆者が言いたい1文』と『対比・接続語』の道しるべを追うのがコツです。`,
        analogyTip:
          "本文は『しかし』『つまり』の看板が立っている迷路のようなもの。看板の直後に一番大事な答えが隠れています。",
        miniQuiz: {
          question:
            "説明文で筆者の主張を一番見つけやすい接続語は『たとえば』と『つまり』のどっち？",
          hint: "具体例を広げているところと、話をひとことで言い直しているところを比べよう。",
          answer: "『つまり』",
          explanation:
            "『たとえば』は具体例、『つまり』は前の内容を要約した筆者のコアメッセージです。",
        },
      };
  }
}

function getRootCauseMessage(input: WhylyTutorRequest): string {
  switch (input.stuckPattern) {
    case "formula_meaning":
      return "手順だけ先に覚えてしまい、『そもそも何を求める道具なのか』が頭の中でつながっていない状態です。";
    case "problem_approach":
      return "問題文の条件を一度に頭の中で処理しようとして、『既知の情報』と『聞かれていること』が混ざっている状態です。";
    case "word_memorization":
      return "言葉や用語を単独の記号として詰め込もうとして、理由やイメージの引っかかりが足りない状態です。";
    case "careless_mistake":
      return "理解はできているのに、途中の書き出しや見直し基準が曖昧なため『うっかり落とし』が起きやすい状態です。";
    case "from_zero":
      return "範囲が広く見えてしまい、最初に見直すべき1つの土台（コアの単元）が絞れていない状態です。";
  }
}

export function buildRuleBasedWhylyTutorPlan(
  input: WhylyTutorRequest,
): WhylyTutorPlan {
  const subjectLabel = TUTOR_SUBJECT_LABELS[input.subject];
  const gradeLabel = TUTOR_GRADE_LABELS[input.grade];
  const content = getCorePrincipleBySubject(input.subject, input.topic);
  const styleLine =
    input.explanationStyle === "gentle_analogy"
      ? content.analogyTip
      : input.explanationStyle === "visual_table"
        ? "ノートを左右2列に分けて『分かっていること｜聞かれていること』を箇条書きで見える化しましょう。"
        : "1行ごとに『なぜこの操作をしたか』を小さく矢印メモしながら進めましょう。";

  const steps: readonly TutorStep[] = [
    {
      stepNumber: 1,
      heading: "まずはゴールをひとことで言い換える",
      body: `${gradeLabel}の${subjectLabel}「${input.topic}」では、いきなり問題に手をつける前に『結局、何を答える問題か』を自分の言葉で10文字くらいに縮めます。`,
      guidingQuestion:
        "いま一番モヤッとしているのは、用語の意味？それとも途中の考え方？",
    },
    {
      stepNumber: 2,
      heading: "「なぜそうなるか」の土台をつなぐ",
      body: `${content.principle} ${styleLine}`,
      guidingQuestion:
        "今の説明を、友だちに15秒で話すとしたらどの言葉が一番しっくりくる？",
    },
    {
      stepNumber: 3,
      heading: "最小の具体例で1回だけ確かめる",
      body: "難しい応用問題ではなく、一番かんたんな例題を1問だけ『理由を声に出しながら』解いてみます。ここが説明できれば、テストの形が変わっても崩れません。",
      guidingQuestion:
        "もし数値や条件が1つ変わったら、答えが増えるか減るか先に予想できる？",
    },
  ];

  const noteLine =
    input.note.length > 0
      ? `「${input.note}」という点も踏まえて整理しています。`
      : "焦って全部を一気に埋めなくても大丈夫です。";

  return {
    rootCause: getRootCauseMessage(input),
    corePrinciple: content.principle,
    steps,
    miniQuiz: content.miniQuiz,
    nextStep:
      "まずは下の確認ミニ問題を、ヒントを見る前に10秒だけ考えてみてください。当たったら、教科書の基本例題を同じ理由説明で1問だけ解けば今日は十分です。",
    tutorAdvice: `${noteLine}答えを丸暗記するより、「ああ、そういうことか」を1個つかむほうがずっと忘れにくいかなと思います。ピンとこなければ、もう1段やさしく言い換えましょう。`,
  };
}

export function buildSimplerTutorRequest(
  request: WhylyTutorRequest,
): TutorSimplerAdjustment | null {
  if (request.explanationStyle !== "gentle_analogy") {
    return {
      nextRequest: { ...request, explanationStyle: "gentle_analogy" },
      userLabel: "もっとやさしく言い換える",
      coachIntro:
        "わかりました。たとえ話を使ったやさしい解説に切り替えて組み直しました。",
    };
  }

  if (request.stuckPattern !== "from_zero") {
    return {
      nextRequest: { ...request, stuckPattern: "from_zero" },
      userLabel: "もっとやさしく言い換える",
      coachIntro:
        "わかりました。もう少し手前の基礎の土台から整理し直しました。",
    };
  }

  return null;
}

export function formatTutorPlanAsText(
  input: WhylyTutorRequest,
  plan: WhylyTutorPlan,
): string {
  const lines = [
    "【レンタルたっちゃん｜家庭教師ステップ解説】",
    `条件: ${TUTOR_GRADE_LABELS[input.grade]} / ${TUTOR_SUBJECT_LABELS[input.subject]} / ${input.topic}`,
    `スタイル: ${TUTOR_STYLE_LABELS[input.explanationStyle]}`,
    "",
    "■ つまずきの正体",
    plan.rootCause,
    "",
    "■ なぜそうなるのか（原理）",
    plan.corePrinciple,
    "",
    "■ 納得の3ステップ",
    ...plan.steps.map(
      (step) =>
        `${step.stepNumber}. ${step.heading}\n   ${step.body}\n   問いかけ: ${step.guidingQuestion}`,
    ),
    "",
    "■ 確認ミニ問題",
    `Q: ${plan.miniQuiz.question}`,
    `ヒント: ${plan.miniQuiz.hint}`,
    `答え: ${plan.miniQuiz.answer}`,
    `解説: ${plan.miniQuiz.explanation}`,
    "",
    "■ 次の1問・復習のコツ",
    plan.nextStep,
    "",
    "■ たっちゃんの一言",
    plan.tutorAdvice,
  ];
  return lines.join("\n");
}
