import type { AiUsageSummary } from "./billing.ts";
import type { AppliedPrinciple } from "./knowledge-context.ts";
import {
  type CoachGenerationMode,
  type ValidationResult,
  isBoundedNonEmptyString,
  isOneOf,
  isRecord,
} from "./shift-common.ts";

export type StudentGrade = "middle_school";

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

export type TutorUrgency =
  | "exam_tomorrow"
  | "exam_soon"
  | "homework"
  | "regular";

export type TutorCurrentLevel = "beginner" | "shaky" | "apply_gap";

export interface WhylyTutorRequest {
  readonly grade: StudentGrade;
  readonly subject: TutorSubject;
  readonly topic: string;
  readonly stuckPattern: StuckPattern;
  readonly explanationStyle: ExplanationStyle;
  readonly tutorUrgency?: TutorUrgency;
  readonly tutorLevel?: TutorCurrentLevel;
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

const VALID_GRADES: readonly StudentGrade[] = ["middle_school"];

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

const VALID_TUTOR_URGENCIES: readonly TutorUrgency[] = [
  "exam_tomorrow",
  "exam_soon",
  "homework",
  "regular",
];

const VALID_TUTOR_LEVELS: readonly TutorCurrentLevel[] = [
  "beginner",
  "shaky",
  "apply_gap",
];

export const TUTOR_URGENCY_LABELS: Readonly<Record<TutorUrgency, string>> = {
  exam_tomorrow: "明日・直前のテスト（時間がない）",
  exam_soon: "1〜2週間後にテストがある",
  homework: "宿題・ワークを進めたい",
  regular: "ふだんの予習・復習",
};

export const TUTOR_LEVEL_LABELS: Readonly<Record<TutorCurrentLevel, string>> = {
  beginner: "ほぼ初めて・土台から知りたい",
  shaky: "授業は聞いたけど曖昧",
  apply_gap: "基本は解けるが応用で止まる",
};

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
  middle_school: "中学生",
};

export const TUTOR_SUBJECT_LABELS: Readonly<Record<TutorSubject, string>> = {
  math: "数学",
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
    errors.push("現在は中学生向けのみ対応しています。");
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

  let tutorUrgency: TutorUrgency | undefined;
  if (raw.tutorUrgency !== undefined) {
    if (!isOneOf(raw.tutorUrgency, VALID_TUTOR_URGENCIES)) {
      errors.push("時期・期限を正しく選択してください。");
    } else {
      tutorUrgency = raw.tutorUrgency;
    }
  }

  let tutorLevel: TutorCurrentLevel | undefined;
  if (raw.tutorLevel !== undefined) {
    if (!isOneOf(raw.tutorLevel, VALID_TUTOR_LEVELS)) {
      errors.push("今の理解度を正しく選択してください。");
    } else {
      tutorLevel = raw.tutorLevel;
    }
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
      ...(tutorUrgency !== undefined ? { tutorUrgency } : {}),
      ...(tutorLevel !== undefined ? { tutorLevel } : {}),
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

interface TopicGuideEntry {
  readonly keywords: readonly string[];
  readonly analogyTip: string;
  readonly miniQuiz: TutorMiniQuiz;
}

const TOPIC_GUIDE_ENTRIES: Readonly<
  Record<TutorSubject, readonly TopicGuideEntry[]>
> = {
  math: [
    {
      keywords: ["一次関数", "傾き", "切片", "比例"],
      analogyTip:
        "数式をいきなり解かず、たとえば『おこづかいが毎日同じ額ずつ増える』のような生活の変化に置き換えてみましょう。",
      miniQuiz: {
        question:
          "1つ100円のりんごをx個買い、50円の袋に入れるとき、合計金額yをxの式にするとどうなる？",
        hint: "変わらない最初の金額と、個数ごとに増える金額を分けて考えよう。",
        answer: "y = 100x + 50",
        explanation:
          "袋代50円は固定（切片）、1個増えるごとに100円増えるのが変化の割合（傾き）です。意味を言葉で置けば式が自然に立ちます。",
      },
    },
    {
      keywords: ["連立方程式", "文章題"],
      analogyTip:
        "文章を1文ずつ区切って、『合計』や『差』を表す言葉に線だけ引くと、式にすべき関係が見えてきます。",
      miniQuiz: {
        question:
          "「りんごx個とみかんy個で合計8個」を式にすると？また、もう1つ式が必要になる理由は？",
        hint: "わからない文字の数と、必要な式の本数を比べてみよう。",
        answer:
          "x + y = 8。分からない文字が2つあるため、式も2本そろえると1組に決まる。",
        explanation:
          "x + y = 8 だけでは (1,7) や (3,5) など何組も当てはまります。もう1つの条件を式にして2本そろえることで答えが1つに絞れます。",
      },
    },
    {
      keywords: ["図形の証明", "証明", "合同", "相似"],
      analogyTip:
        "証明は『探偵の証拠メモ』と同じです。いきなり結論を言わず、使える証拠（仮定・共通な辺・対頂角など）を3つ並べてからつなげます。",
      miniQuiz: {
        question:
          "2つの三角形が合同だと示すために、結論の「辺が等しい」より先にそろえるべきものは何？",
        hint: "三角形の合同を認めてもらうための『証拠セット』を思い出そう。",
        answer: "合同条件に合う3つの等しい組（仮定・共通な辺・対頂角など）",
        explanation:
          "いきなり「辺が等しい」とは書けません。まず合同条件に合う3つの根拠をそろえて合同を示し、そのあと「対応する辺は等しい」と結論へつなぎます。",
      },
    },
    {
      keywords: ["確率", "場合の数", "サイコロ", "樹形図"],
      analogyTip:
        "確率は『全部で何通りの枝分かれがあるか』を樹形図や表で見える化すると、足し算と掛け算の迷いが消えます。",
      miniQuiz: {
        question:
          "サイコロを2回投げるとき、出た目の組み合わせは全部で何通り？『12通り』にならない理由は？",
        hint: "1回目に「1」が出たとき、2回目には何通りの出方があるか数えてみよう。",
        answer:
          "36通り。1回目の6通りそれぞれに対して2回目も6通りあるため掛ける。",
        explanation:
          "6 + 6 ではなく、6通り × 6通り = 36通りです。表（6×6マス）や樹形図にすると「組み合わせを掛ける理由」が目で納得できます。",
      },
    },
  ],
  english: [
    {
      keywords: ["be動詞", "一般動詞"],
      analogyTip:
        "英語の動詞は『＝（イコール）でつなぐ状態（be動詞）』と『動き・行動（一般動詞）』の2チームに分けて考えるとスッキリします。",
      miniQuiz: {
        question:
          "「あなたは毎日サッカーをしますか？」を英語の疑問文にするとき、最初に置くのは Do と Are のどっち？",
        hint: "「プレイする（動き）」がある文は、be動詞と一般動詞のどちらのチームかな？",
        answer: "Do（Do you play soccer every day?）",
        explanation:
          "play は『動き』を表す一般動詞なので、疑問文や否定文では Do の助けを借ります。状態を表す be動詞（am/are/is）とは役割が別です。",
      },
    },
    {
      keywords: ["不定詞", "動名詞"],
      analogyTip:
        "to＋動詞の原形（不定詞）は『これから向かう未来っぽい矢印』、〜ing（動名詞）は『今やっている・すでに経験しているイメージ』とつかむと区別しやすくなります。",
      miniQuiz: {
        question:
          "「泳ぐことを楽しむ」を英語にするとき、enjoy の後ろに置けるのは swimming と to swim のどっち？",
        hint: "enjoy は「今していること・経験していること」と相性がいい動詞だよ。",
        answer: "swimming（動名詞）",
        explanation:
          "enjoy の後ろは動名詞（〜ing）だけを取り、enjoy swimming が正解です。like のように両方使える動詞と、片方だけ取る動詞をペアで整理すると忘れにくくなります。",
      },
    },
    {
      keywords: ["過去形", "現在完了"],
      analogyTip:
        "過去形は『昔の写真の1枚（今とは切り離されている）』、現在完了は『過去から今までずーっと伸びる線』として時間軸でイメージします。",
      miniQuiz: {
        question:
          "「昨日その映画を見た」と「（もう）その映画を見たことがある」で、過去形を使うのはどっち？",
        hint: "「昨日（yesterday）」のように、過去の1つの時点がはっきり決まっている文に注目しよう。",
        answer: "「昨日その映画を見た」（過去形）",
        explanation:
          "yesterday のように『いつ』と過去の1点に切り離された出来事は過去形を使います。今とのつながり（完了・経験・継続）を言いたいときは現在完了です。",
      },
    },
    {
      keywords: ["長文"],
      analogyTip:
        "英文長文は『最初から全部を完璧に訳すパズル』ではなく、まず話の流れをザックリつかむ新聞読みのイメージで進めます。",
      miniQuiz: {
        question:
          "英語の長文で知らない単語が1つ出てきたとき、すぐ辞書を引く前にまず何をすると止まりにくい？",
        hint: "1つの単語だけに止まらず、周りにある知っている言葉をつなげてみよう。",
        answer:
          "いったんスルーし、前後のつながりから『だいたいこんな話』と予想して読み進める。",
        explanation:
          "テスト本番でも知らない単語は必ず出ます。まずは『良い意味っぽいか・悪い意味っぽいか』や主語・動詞の骨格から予想して流れをつかむのが実戦的です。",
      },
    },
  ],
  science: [
    {
      keywords: ["オーム", "回路", "電圧", "電流", "抵抗"],
      analogyTip:
        "電気は『水道ホースの水圧（電圧）・水の流れ（電流）・細さ（抵抗）』に置き換えると感覚でつかめます。",
      miniQuiz: {
        question:
          "同じ電圧で抵抗を2倍に大きくしたら、流れる電流は増える？減る？",
        hint: "ホースをギュッと細くしたら、水の流れやすさはどうなるかイメージしてみよう。",
        answer: "減る（半分になる）",
        explanation:
          "流れにくさ（抵抗）が2倍になれば、同じ押し出し力（電圧）では流れ（電流）は半分になります。",
      },
    },
    {
      keywords: ["化学反応式", "質量", "原子", "酸化", "分解"],
      analogyTip:
        "化学反応は『レゴブロックの組み替え』と同じです。パーツの数は反応の前とあとで1個も増えたり消えたりしません。",
      miniQuiz: {
        question:
          "水が電気分解で水素と酸素に分かれるとき、反応の前後で全体の質量と原子の合計数はどうなる？",
        hint: "原子というパーツを『組み替えただけ』だとしたら、合計は変わるかな？",
        answer: "質量も原子の合計数も変わらない（質量保存の法則）",
        explanation:
          "化学反応では原子の組み合わせが変わるだけで、新しく生まれたり消えたりしません。だから反応式の左右で原子の数をそろえます。",
      },
    },
    {
      keywords: [
        "運動とエネルギー",
        "位置エネルギー",
        "運動エネルギー",
        "力学",
        "速さ",
      ],
      analogyTip:
        "エネルギーは『おこづかいのポケット移動』のイメージです。高い所にある貯金（位置）を、落ちながらスピード（運動）へ移していきます。",
      miniQuiz: {
        question:
          "ボールを高い所から落として下がっていくとき、位置エネルギーと運動エネルギーはどう変化する？",
        hint: "高さが低くなる分、ボールのスピードがどうなるかをセットで見よう。",
        answer:
          "位置エネルギーが減り、その分だけ運動エネルギーが増える（合計はほぼ一定）",
        explanation:
          "摩擦や空気抵抗がなければ、力学的エネルギー（位置＋運動）の合計は保たれます。片方が減った分だけもう片方に移るイメージです。",
      },
    },
    {
      keywords: ["天気図", "前線", "気圧", "温暖", "寒冷"],
      analogyTip:
        "寒冷前線は『冷たい空気がブルドーザーのように暖かい空気を押し上げる』場面として頭の中で動かすと、雨や気温の変化がすぐ思い出せます。",
      miniQuiz: {
        question:
          "寒冷前線が通りすぎたあと、気温と雨の降り方はどう変わりやすい？",
        hint: "冷たくて重い空気が下に入り込み、暖かい空気を急に押し上げるとどうなるかな？",
        answer:
          "気温は下がり、狭い範囲に短時間の強い雨（にわか雨）が降りやすい。",
        explanation:
          "暖かい空気が急に上へ押し上げられるため背の高い雲（積乱雲）ができやすく、通過後は冷たい空気に入れ替わって気温が下がります。",
      },
    },
  ],
  social: [
    {
      keywords: ["歴史", "因果", "時代", "幕府", "明治", "戦争"],
      analogyTip:
        "『当時の人たちがどんな困りごとを解決したくてそうしたか』と物語のように1行で言い換えてみましょう。",
      miniQuiz: {
        question:
          "歴史の出来事を1つ覚えるとき、『いつ起きたか』とセットで押さえると記述問題に強くなる2つは？",
        hint: "出来事の『前』と『後ろ』をつなぐ2つの矢印を考えてみよう。",
        answer:
          "『なぜ起きたか（背景・原因）』と『その後どう変わったか（結果・影響）』",
        explanation:
          "用語や年号を単体で暗記するより、原因 → 出来事 → 結果の1本線でつないでおくと、並べ替えや理由記述の問題にそのまま使えます。",
      },
    },
    {
      keywords: ["地理", "気候", "雨温図", "グラフ"],
      analogyTip:
        "雨温図は『気温の山がどこにあるか』と『雨の棒が高いか低いか』の2ステップだけで読むと迷いにくくなります。",
      miniQuiz: {
        question:
          "雨温図（気温の折れ線と降水量の棒グラフ）で、まず最初に見ると南半球か北半球か分かるポイントは？",
        hint: "日本の夏（7〜8月）は、南半球では何という季節かな？",
        answer:
          "気温の折れ線が一番高くなる月（7〜8月なら北半球、1〜2月なら南半球）",
        explanation:
          "赤道をはさんで夏と冬が逆になるため、気温の山の位置を見るだけで南北をすぐ見分けられます。そのあと降水量を見て気候帯を絞ります。",
      },
    },
    {
      keywords: ["三権分立", "公民", "国会", "内閣", "裁判所", "憲法"],
      analogyTip:
        "ルールを作る人・実行する人・違反を判定する人を同じ1人に任せると暴走しやすいので、クラス運営と同じく役割を3つに分けています。",
      miniQuiz: {
        question:
          "法律を作る「国会」、実行する「内閣」、裁判する「裁判所」。三権分立で権限を3つに分ける一番の目的は？",
        hint: "もし1つの機関だけが全部の権限を握ったら、国民にとってどんな危険があるかな？",
        answer:
          "1つの機関に権力が集中して、国民の権利や自由が守られなくなるのを防ぐため。",
        explanation:
          "3つの機関がお互いにチェックし合う（抑制と均衡）ことで、権力の行きすぎを防いで国民の基本的人権を守る仕組みです。",
      },
    },
    {
      keywords: ["需要", "供給", "価格", "市場", "経済"],
      analogyTip:
        "人気ライブのチケットと同じで、『欲しい人が多いのに数が少ない』と値上がりし、『余っている』と値下がりする身近な感覚でOKです。",
      miniQuiz: {
        question:
          "夏の猛暑で冷たい飲み物を「買いたい人」が急に増えたのに商品の数は同じとき、価格はどう動きやすい？",
        hint: "売り切れそうな人気商品と、棚にたくさん余っている商品を比べてみよう。",
        answer: "上がりやすい（需要が供給を上回るため）",
        explanation:
          "買いたい量（需要）が売りたい量（供給）より多い状態では、高くても買いたい人がいるため価格が上がりやすくなります。",
      },
    },
  ],
  japanese: [
    {
      keywords: ["論説文", "説明文", "根拠", "筆者の主張"],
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
    },
    {
      keywords: ["古文", "主語", "敬語"],
      analogyTip:
        "古文は『同じ主語なら省略する』のがルールです。会話のカギかっこや、話が切り替わる目印だけ拾って人物メモをつけます。",
      miniQuiz: {
        question:
          "古文で主語が省略されているとき、どこを見ると主語が入れ替わったか気づきやすい？",
        hint: "セリフの前後や、文をつなぐ小さな言葉（助詞）に注目してみよう。",
        answer: "「を・に・ば」の後ろや、会話文（〜と言ふ）・敬語の向き",
        explanation:
          "古文では同じ主語が続くと省略されます。接続助詞「を・に・ば」の後ろや会話文の近くでは別の人物に入れ替わりやすいため、そこだけ印を付けると追いやすくなります。",
      },
    },
    {
      keywords: ["物語文", "記述", "気持ち", "心情"],
      analogyTip:
        "登場人物の気持ちは『自分ならどう思うか』ではなく、本文の中に落ちている行動やセリフの証拠から組み立てます。",
      miniQuiz: {
        question:
          "物語文で「登場人物の気持ちを書きなさい」と聞かれたとき、自分の感想ではなく本文のどこから拾うとズレにくい？",
        hint: "気持ちは直接書かれていなくても、その人の行動や会話に表れやすいよ。",
        answer:
          "その人物の『セリフ』『表情・しぐさ』『きっかけになった出来事』",
        explanation:
          "記述問題では「きっかけ（出来事）＋気持ち＋行動の変化」を本文の言葉でつなぐと、採点ポイントとズレずに書けるようになります。",
      },
    },
    {
      keywords: ["文法", "品詞", "活用", "形容"],
      analogyTip:
        "品詞は『言い切りの形』と『後ろに名詞を置いたとき』の2チェックで見分けると、丸暗記よりずっと早くなります。",
      miniQuiz: {
        question:
          "「美しい」「走る」「静かだ」のうち、言い切りが「だ」で終わり、後ろに名詞が来ると「〜な」に変わる品詞は？",
        hint: "「〜部屋」のようにつなげて、3つの言葉を言い比べてみよう。",
        answer: "形容動詞（「静かだ」→「静かな部屋」）",
        explanation:
          "「美しい」は『い』で終わる形容詞、「走る」は『ウ段』で終わる動詞、「静かだ」は『だ』で終わり名詞の前で『な』になる形容動詞です。",
      },
    },
  ],
};

function getSubjectCorePrinciple(subject: TutorSubject, topic: string): string {
  const isOverview = topic === FALLBACK_TOPIC_PRESET.value;
  const label = isOverview
    ? `${TUTOR_SUBJECT_LABELS[subject]}の勉強`
    : `「${topic}」`;
  switch (subject) {
    case "math":
      return `${label}は公式の丸暗記ではなく、『何が変わると何がどれだけ変わるか（関係）』を言葉にできると一気に楽になります。`;
    case "english":
      return `${label}は日本語に訳す順番を暗記するより、『誰が・何をする（状態）』の骨格を先につかむのが原理です。`;
    case "science":
      return `${label}は用語を単体で覚えるのではなく、『原因 → 現象 → 結果』の因果1本線でつなぐと忘れにくくなります。`;
    case "social":
      return `${label}は年号や用語の点ではなく、『なぜそのルールや出来事が起きたのか（背景と目的）』でつなぐのが近道です。`;
    case "japanese":
      return `${label}は感覚で読むのではなく、『筆者が言いたい1文・出来事の根拠』と『対比・接続語』の道しるべを追うのがコツです。`;
  }
}

function buildFallbackAnalogyTip(subject: TutorSubject, topic: string): string {
  const isOverview = topic === FALLBACK_TOPIC_PRESET.value;
  if (isOverview) {
    return "いきなり全部をやり直そうとせず、まずは最近のテストやワークを1ページだけ開いて『手が出なかった最初の1問』に付箋を貼ってみましょう。";
  }
  switch (subject) {
    case "math":
      return `「${topic}」はいきなり複雑な計算に入らず、一番小さい数や身近な例に置き換えて『何が起きているか』を言葉にしてみましょう。`;
    case "english":
      return `「${topic}」は完璧な和訳を目指さず、『誰が・どうした』の骨格に丸をつけてから残りの説明パーツを足すイメージで見てみましょう。`;
    case "science":
      return `「${topic}」は用語の丸暗記より、『何が原因で、その結果どう変化するか』を矢印1本でノートに描くとつながりやすくなります。`;
    case "social":
      return `「${topic}」は『当時の人がどんな困りごとを解決したかったか』や『場所・立場の違い』を1行で言い換えてみると覚えやすくなります。`;
    case "japanese":
      return `「${topic}」は感覚だけで選ばず、本文の中で『ここが証拠だ』と思える1文に線を引いてから答えを組み立ててみましょう。`;
  }
}

function buildFallbackMiniQuiz(
  subject: TutorSubject,
  topic: string,
  stuckPattern: StuckPattern,
): TutorMiniQuiz {
  const isOverview = topic === FALLBACK_TOPIC_PRESET.value;
  const label = isOverview
    ? `${TUTOR_SUBJECT_LABELS[subject]}の勉強`
    : `「${topic}」`;

  switch (stuckPattern) {
    case "formula_meaning":
      return {
        question: `${label}で使っている公式・ルールを「友だちに15秒で説明する」としたら、最初の一言で何を伝える？`,
        hint: "計算の手順や用語の暗記ではなく、『そもそも何を知るための道具か』を短く言葉にしてみよう。",
        answer:
          "『何を求めるためのルールか（意味）』と『何と何が関係しているか』",
        explanation:
          "手順より先に役割を自分の言葉で置けると、問題の数字や言い方が変わっても迷わず使えるようになります。",
      };
    case "problem_approach":
      return {
        question: `${label}の問題文を読んで手が止まったとき、最初にノートへ書き出す2つのメモは何？`,
        hint: "全部を頭の中で一度に解こうとせず、文章の中身を2つの箱に分けてみよう。",
        answer: "『分かっている条件』と『最後に聞かれていること』",
        explanation:
          "材料（条件）とゴール（聞かれていること）を分けて書き出すだけで、最初の一手が見つけやすくなります。",
      };
    case "word_memorization":
      return {
        question: `${label}で覚えたい用語やルールがたくさんあるとき、全部を丸暗記するより先に絞るべき数は？`,
        hint: "まずはテストや理解の『土台』になるコアから固めると、残りはつながりで思い出せるよ。",
        answer: "いちばん土台になるコアの2〜3個だけ（理由やイメージとセット）",
        explanation:
          "最初にコアの2〜3個を『なぜそうなるか』と一緒に押さえてから、細かい用語をあとから足す方が忘れにくくなります。",
      };
    case "careless_mistake":
      return {
        question: `${label}でうっかりミスを減らしたいとき、「気をつける」と意識するより先にやると効くことは？`,
        hint: "焦ったときに自分がよく落とすパターンを、先に1つだけ見つけておこう。",
        answer:
          "よく間違えるクセを1つだけ特定し、見直す1か所（符号・単位・聞かれ方など）を決める",
        explanation:
          "「全部見直す」は長続きしません。自分が落としやすい1か所だけに印を付けて確認する仕組みにすると減らせます。",
      };
    case "from_zero":
      return {
        question: `${label}を最初から見直すとき、一番先に開くべきなのは「応用問題」と「基本の例題1問」のどっち？`,
        hint: "土台がグラついたまま量を増やすと、途中でまた同じ場所がモヤッとしてしまうよ。",
        answer: "基本の例題1問（なぜそうなるかを1〜2文で言えるか確かめる）",
        explanation:
          "まずは基本1問を理由込みで説明できるか確認すると、今どこで止まっているのか現在地がはっきり見えます。",
      };
  }
}

function getCorePrincipleBySubject(
  subject: TutorSubject,
  topic: string,
  stuckPattern: StuckPattern,
): {
  readonly principle: string;
  readonly analogyTip: string;
  readonly miniQuiz: TutorMiniQuiz;
} {
  const isOverview = topic === FALLBACK_TOPIC_PRESET.value;
  const matched = isOverview
    ? undefined
    : TOPIC_GUIDE_ENTRIES[subject].find((entry) =>
        entry.keywords.some((keyword) => topic.includes(keyword)),
      );

  return {
    principle: getSubjectCorePrinciple(subject, topic),
    analogyTip: matched
      ? matched.analogyTip
      : buildFallbackAnalogyTip(subject, topic),
    miniQuiz: matched
      ? matched.miniQuiz
      : buildFallbackMiniQuiz(subject, topic, stuckPattern),
  };
}

function getRootCauseMessage(input: WhylyTutorRequest): string {
  const base = (() => {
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
  })();

  if (input.tutorLevel === "beginner") {
    return `${base} まだ土台が固まりきっていない段階なので、難しい用語よりイメージから入るほうが近道です。`;
  }
  if (input.tutorLevel === "apply_gap") {
    return `${base} 基本は押さえられているので、問題文から『最初の一手』を選ぶところだけつなげば解けるようになります。`;
  }
  return base;
}

export function buildRuleBasedWhylyTutorPlan(
  input: WhylyTutorRequest,
): WhylyTutorPlan {
  const subjectLabel = TUTOR_SUBJECT_LABELS[input.subject];
  const gradeLabel = TUTOR_GRADE_LABELS[input.grade];
  const content = getCorePrincipleBySubject(
    input.subject,
    input.topic,
    input.stuckPattern,
  );
  const isOverview = input.topic === FALLBACK_TOPIC_PRESET.value;
  const stepTopicLabel = isOverview
    ? `${gradeLabel}の${subjectLabel}でどこから手をつけるか迷うとき`
    : `${gradeLabel}の${subjectLabel}「${input.topic}」`;
  const styleLine =
    input.explanationStyle === "gentle_analogy"
      ? content.analogyTip
      : input.explanationStyle === "visual_table"
        ? "ノートを左右2列に分けて『分かっていること｜聞かれていること』を箇条書きで見える化しましょう。"
        : "1行ごとに『なぜこの操作をしたか』を小さく矢印メモしながら進めましょう。";

  const urgencyFocus =
    input.tutorUrgency === "exam_tomorrow"
      ? "明日のテストですぐ点につながるポイントに絞って確認します。"
      : "";

  const steps: readonly TutorStep[] = [
    {
      stepNumber: 1,
      heading: "まずはゴールをひとことで言い換える",
      body: isOverview
        ? `${stepTopicLabel}は、全部を一度にやり直さず『どこまではわかってて、どこから止まったか』を1つだけ見つけます。${urgencyFocus}`
        : `${stepTopicLabel}では、いきなり問題に手をつける前に『結局、何を答える問題か』を自分の言葉で10文字くらいに縮めます。${urgencyFocus}`,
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

  const urgencyNextStep =
    input.tutorUrgency === "exam_tomorrow"
      ? "明日のテスト直前なので、全部を浅く触らず配点が大きい・得意で伸びそうな1〜2単元に割り切りましょう。確認ミニ問題ができたら早めに寝て本番の集中力を残してください。"
      : input.tutorUrgency === "exam_soon"
        ? "確認ミニ問題をヒントなしで解けたあと、ワークの基本問題を印付きで2〜3問だけ解き直し、テスト3日前に自分の言葉でもう1回説明できるか試しましょう。"
        : input.tutorUrgency === "homework"
          ? "まず5〜10分だけ考えて手が止まったらヒントを見て前に進めます。今日は『基本1問＋確認ミニ問題』が終われば十分です。"
          : "まずは下の確認ミニ問題を、ヒントを見る前に10秒だけ考えてみてください。当たったら、教科書の基本例題を同じ理由説明で1問だけ解けば今日は十分です。";

  const levelPrefix =
    input.tutorLevel === "beginner"
      ? "まずは用語と土台からゆっくり入っています。"
      : input.tutorLevel === "apply_gap"
        ? "基本は押さえられているので、応用へつなぐ1行目の見方に絞って整理しています。"
        : "";

  return {
    rootCause: getRootCauseMessage(input),
    corePrinciple: content.principle,
    steps,
    miniQuiz: content.miniQuiz,
    nextStep: urgencyNextStep,
    tutorAdvice: `${levelPrefix}${noteLine}答えを丸暗記するより、「ああ、そういうことか」を1個つかむほうがずっと忘れにくいかなと思います。ピンとこなければ、もう1段やさしく言い換えましょう。`,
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
