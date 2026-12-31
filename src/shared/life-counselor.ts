import type { AiUsageSummary } from "./billing.ts";
import {
  type AppliedPrinciple,
  stripInvisibleAndControlChars,
} from "./knowledge-context.ts";
import {
  type CoachGenerationMode,
  type ValidationResult,
  isBoundedNonEmptyString,
  isOneOf,
  isRecord,
} from "./shift-common.ts";

export type LifeTopic =
  | "career"
  | "relationships"
  | "future_money"
  | "purpose"
  | "burnout";

export type EmotionalLoad = "curious" | "stuck" | "heavy" | "exhausted";

export type CounselingGoal =
  | "organize_thoughts"
  | "compare_options"
  | "just_listen"
  | "tiny_step";

export type CounselingTone =
  | "gentle_empathy"
  | "balanced_organize"
  | "encouraging_push";

export type LifeEnergyFoundation =
  | "solid"
  | "low_sleep"
  | "foundation_slipping";

export interface LifeCounselorRequest {
  readonly topic: LifeTopic;
  readonly emotionalLoad: EmotionalLoad;
  readonly lifeEnergy?: LifeEnergyFoundation;
  readonly currentWorry: string;
  readonly goal: CounselingGoal;
  readonly tone: CounselingTone;
  readonly note: string;
}

export interface LifeOption {
  readonly label: string;
  readonly merit: string;
  readonly caution: string;
}

export interface LifeCounselorNote {
  readonly acknowledgment: string;
  readonly coreValueAxis: string;
  readonly options: readonly LifeOption[];
  readonly tinyStep: string;
  readonly letGoBelief: string;
  readonly counselorAdvice: string;
  readonly safetyNotice: string;
}

export interface LifeCounselorResponse {
  readonly note: LifeCounselorNote;
  readonly mode: CoachGenerationMode;
  readonly generatedAt: string;
  readonly appliedPrinciples?: readonly AppliedPrinciple[];
  readonly quotaExceeded?: boolean;
  readonly aiUsage?: AiUsageSummary;
}

export interface LifeAdjustment {
  readonly nextRequest: LifeCounselorRequest;
  readonly userLabel: string;
  readonly coachIntro: string;
}

export interface WorryPreset {
  readonly value: string;
  readonly label: string;
}

export interface LifeToneChoice {
  readonly value: CounselingTone;
  readonly label: string;
}

const VALID_TOPICS: readonly LifeTopic[] = [
  "career",
  "relationships",
  "future_money",
  "purpose",
  "burnout",
];

const VALID_EMOTIONAL_LOADS: readonly EmotionalLoad[] = [
  "curious",
  "stuck",
  "heavy",
  "exhausted",
];

const VALID_GOALS: readonly CounselingGoal[] = [
  "organize_thoughts",
  "compare_options",
  "just_listen",
  "tiny_step",
];

const VALID_TONES: readonly CounselingTone[] = [
  "gentle_empathy",
  "balanced_organize",
  "encouraging_push",
];

const VALID_LIFE_ENERGIES: readonly LifeEnergyFoundation[] = [
  "solid",
  "low_sleep",
  "foundation_slipping",
];

export const LIFE_ENERGY_LABELS: Readonly<
  Record<LifeEnergyFoundation, string>
> = {
  solid: "眠れていて生活リズムは大丈夫",
  low_sleep: "少し寝不足・気力が落ち気味",
  foundation_slipping: "睡眠や食欲など生活の土台が崩れ始めている",
};

export const MAX_LIFE_WORRY_LENGTH = 120;
export const MAX_LIFE_NOTE_LENGTH = 300;

export const DEFAULT_LIFE_COUNSELOR_REQUEST: LifeCounselorRequest = {
  topic: "career",
  emotionalLoad: "stuck",
  currentWorry: "今の仕事を続けるか、新しい環境に移るか迷っている",
  goal: "organize_thoughts",
  tone: "balanced_organize",
  note: "",
};

export const LIFE_TOPIC_LABELS: Readonly<Record<LifeTopic, string>> = {
  career: "仕事・キャリア",
  relationships: "人間関係・職場",
  future_money: "将来・お金の不安",
  purpose: "やりたいこと・生き方",
  burnout: "疲れ・燃え尽き",
};

export const LIFE_LOAD_LABELS: Readonly<Record<EmotionalLoad, string>> = {
  curious: "モヤっと考えたい・壁打ちしたい",
  stuck: "迷っていて決断できない",
  heavy: "気持ちが重く、少ししんどい",
  exhausted: "かなり疲れていて、限界に近い",
};

export const LIFE_GOAL_LABELS: Readonly<Record<CounselingGoal, string>> = {
  organize_thoughts: "頭の中を整理したい",
  compare_options: "選択肢を比べたい",
  just_listen: "まずは話を聞いてほしい",
  tiny_step: "無理ない小さな一歩だけ決めたい",
};

export const LIFE_TONE_LABELS: Readonly<Record<CounselingTone, string>> = {
  balanced_organize: "温かく整理してほしい",
  gentle_empathy: "もっと優しく受け止めてほしい",
  encouraging_push: "少し背中を押してほしい",
};

const WORRY_PRESET_MAP: Readonly<Record<LifeTopic, readonly string[]>> = {
  career: [
    "今の仕事を続けるか、新しい環境に移るか迷っている",
    "頑張っているのにやりがいや成長実感が見えにくい",
    "管理や責任が増えて、この先どう働くか悩んでいる",
    "自分に合う役割が分からなくなっている",
  ],
  relationships: [
    "職場や周囲の人に気を使いすぎて疲れてしまう",
    "意見が合わない相手との距離感がわからない",
    "断りたいのに引き受けてしまい、あとで苦しくなる",
    "本音を話せる相手が少なくて孤独感がある",
  ],
  future_money: [
    "この先の収入や生活が漠然と不安で落ち着かない",
    "新しい挑戦をしたいけど、リスクが怖くて動けない",
    "周りと比べて焦ってしまい、自分のペースが乱れる",
    "何から優先して備えればいいのか分からない",
  ],
  purpose: [
    "本当にやりたいことが何か分からなくなってきた",
    "やりたい気持ちはあるのに、毎日が流れて一歩が出ない",
    "得意なことをどう人の役に立てるか整理したい",
    "今の延長線上にいたいのか一度立ち止まりたい",
  ],
  burnout: [
    "気力が湧かず、好きだったことにも手が伸びない",
    "いつも頭にタスクが残っていて休んだ気がしない",
    "「もっと頑張らないと」と自分を責めてしまう",
    "小さなことでも気持ちが揺れやすくなっている",
  ],
};

const HIGH_DISTRESS_KEYWORDS: readonly string[] = [
  "死にたい",
  "しにたい",
  "消えたい",
  "きえたい",
  "自傷",
  "じしょう",
  "自殺",
  "じさつ",
  "生きていたくない",
  "いきていたくない",
  "生きているのがつらい",
  "生きてるのがつらい",
  "オーバードーズ",
  "虐待",
  "暴力",
  "眠れない",
  "限界",
  "パニック",
];

const HIGH_DISTRESS_ASCII_PATTERNS: readonly RegExp[] = [
  /(?<![a-z])dv(?![a-z])/,
  /(?<![a-z])od(?![a-z])/,
];

function normalizeForMatch(text: string): string {
  return stripInvisibleAndControlChars(text)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\-_・.,、。]/g, "");
}

export const STANDARD_SAFETY_NOTICE =
  "※ この回答は考えを整理するための対話サポートであり、医療・心理診断・法律・金融の専門助言ではありません。体調や深刻なお悩みがある場合は、医師や各専門窓口へのご相談を優先してください。";

export const HIGH_DISTRESS_SAFETY_NOTICE =
  "※ いまはかなり消耗している状態かもしれません。無理に答えを出さず、まずは休むこと・身近な人や専門窓口を頼ることを最優先にしてください。医療・心理診断・法律・金融の専門助言ではありません。\n・よりそいホットライン（24時間・無料）: 0120-279-338（岩手・宮城・福島からは 0120-279-226）\n・こころの健康相談統一ダイヤル: 0570-064-556\n・危険や緊急性を感じる場合は、迷わず 110・119 または最寄りの医療機関へ連絡してください。";

export type DistressCheckContext = Pick<
  LifeCounselorRequest,
  "topic" | "emotionalLoad" | "lifeEnergy" | "currentWorry" | "note"
>;

export function buildLifeWorryPresets(
  topic: LifeTopic,
): readonly WorryPreset[] {
  return WORRY_PRESET_MAP[topic].map((text) => ({ value: text, label: text }));
}

export function isHighDistressContext(input: DistressCheckContext): boolean {
  if (input.emotionalLoad === "exhausted") {
    return true;
  }
  if (input.lifeEnergy === "foundation_slipping") {
    return true;
  }
  if (input.topic === "burnout" && input.emotionalLoad === "heavy") {
    return true;
  }
  const combined = normalizeForMatch(`${input.currentWorry} ${input.note}`);
  if (
    HIGH_DISTRESS_KEYWORDS.some((keyword) =>
      combined.includes(normalizeForMatch(keyword)),
    )
  ) {
    return true;
  }
  const wordSafeText = stripInvisibleAndControlChars(
    `${input.currentWorry} ${input.note}`,
  )
    .normalize("NFKC")
    .toLowerCase();
  return HIGH_DISTRESS_ASCII_PATTERNS.some((pattern) =>
    pattern.test(wordSafeText),
  );
}

export function getLifeToneChoices(
  context: DistressCheckContext,
): readonly LifeToneChoice[] {
  const all: readonly LifeToneChoice[] = [
    { value: "balanced_organize", label: LIFE_TONE_LABELS.balanced_organize },
    { value: "gentle_empathy", label: LIFE_TONE_LABELS.gentle_empathy },
    { value: "encouraging_push", label: LIFE_TONE_LABELS.encouraging_push },
  ];
  if (isHighDistressContext(context)) {
    return all.filter((choice) => choice.value !== "encouraging_push");
  }
  return all;
}

export function enforceSafetyNotice(
  note: LifeCounselorNote,
  input: DistressCheckContext,
): LifeCounselorNote {
  const safetyNotice = isHighDistressContext(input)
    ? HIGH_DISTRESS_SAFETY_NOTICE
    : STANDARD_SAFETY_NOTICE;
  return { ...note, safetyNotice };
}

export function validateLifeCounselorRequest(
  raw: unknown,
): ValidationResult<LifeCounselorRequest> {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["リクエスト形式が正しくありません。"] };
  }

  const errors: string[] = [];

  if (!isOneOf(raw.topic, VALID_TOPICS)) {
    errors.push("相談テーマを正しく選択してください。");
  }
  if (!isOneOf(raw.emotionalLoad, VALID_EMOTIONAL_LOADS)) {
    errors.push("今の気持ちの重さを正しく選択してください。");
  }

  const currentWorry =
    typeof raw.currentWorry === "string" ? raw.currentWorry.trim() : "";
  if (currentWorry.length === 0) {
    errors.push("いまひっかかっていることを入力してください。");
  } else if (currentWorry.length > MAX_LIFE_WORRY_LENGTH) {
    errors.push(
      `相談内容は${MAX_LIFE_WORRY_LENGTH}文字以内で入力してください。`,
    );
  }

  if (!isOneOf(raw.goal, VALID_GOALS)) {
    errors.push("今日のゴールを正しく選択してください。");
  }
  if (!isOneOf(raw.tone, VALID_TONES)) {
    errors.push("返し方のトーンを正しく選択してください。");
  }

  let lifeEnergy: LifeEnergyFoundation | undefined;
  if (raw.lifeEnergy !== undefined) {
    if (!isOneOf(raw.lifeEnergy, VALID_LIFE_ENERGIES)) {
      errors.push("生活の土台を正しく選択してください。");
    } else {
      lifeEnergy = raw.lifeEnergy;
    }
  }

  let note = "";
  if (raw.note !== undefined) {
    if (typeof raw.note !== "string") {
      errors.push("補足は文字列で入力してください。");
    } else {
      note = raw.note.trim();
      if (note.length > MAX_LIFE_NOTE_LENGTH) {
        errors.push(
          `補足は${MAX_LIFE_NOTE_LENGTH}文字以内で入力してください。`,
        );
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const topic = raw.topic as LifeTopic;
  const emotionalLoad = raw.emotionalLoad as EmotionalLoad;
  const rawTone = raw.tone as CounselingTone;
  const highDistress = isHighDistressContext({
    topic,
    emotionalLoad,
    lifeEnergy,
    currentWorry,
    note,
  });
  const tone: CounselingTone =
    highDistress && rawTone === "encouraging_push" ? "gentle_empathy" : rawTone;

  return {
    ok: true,
    data: {
      topic,
      emotionalLoad,
      ...(lifeEnergy !== undefined ? { lifeEnergy } : {}),
      currentWorry,
      goal: raw.goal as CounselingGoal,
      tone,
      note,
    },
  };
}

export function isLifeCounselorNote(
  value: unknown,
): value is LifeCounselorNote {
  if (!isRecord(value)) {
    return false;
  }

  if (
    !isBoundedNonEmptyString(value.acknowledgment, 2000) ||
    !isBoundedNonEmptyString(value.coreValueAxis, 2000) ||
    !isBoundedNonEmptyString(value.tinyStep, 2000) ||
    !isBoundedNonEmptyString(value.letGoBelief, 2000) ||
    !isBoundedNonEmptyString(value.counselorAdvice, 2000) ||
    !isBoundedNonEmptyString(value.safetyNotice, 2000) ||
    !Array.isArray(value.options) ||
    value.options.length < 2 ||
    value.options.length > 3
  ) {
    return false;
  }

  const seenLabels = new Set<string>();
  return value.options.every((item) => {
    if (
      !isRecord(item) ||
      !isBoundedNonEmptyString(item.label, 120) ||
      !isBoundedNonEmptyString(item.merit, 1000) ||
      !isBoundedNonEmptyString(item.caution, 1000)
    ) {
      return false;
    }
    const normalized = item.label.trim();
    if (seenLabels.has(normalized)) {
      return false;
    }
    seenLabels.add(normalized);
    return true;
  });
}

function getCoreValueAxisByTopic(topic: LifeTopic): string {
  switch (topic) {
    case "career":
      return "「肩書きや他人の正解」より、『自分が納得して力を出せる時間と、生活の安心のバランス』が軸になりやすいテーマです。";
    case "relationships":
      return "「全員に好かれること」より、『自分の気力がすり減らない心地よい距離感』を守ることが大事になります。";
    case "future_money":
      return "「ゼロリスクで正解を当てること」より、『最悪のケースでも生活が崩れない小さな安心策を先に持つこと』が心を軽くします。";
    case "purpose":
      return "「一生の天職を今決めること」より、『ちょっと面白そう・少し気が楽になる方へ小さく試すこと』から輪郭が見えてきます。";
    case "burnout":
      return "今は『前に進むこと』より、『エネルギーの漏れを止めて、回復できるリズムを取り戻すこと』が最優先の軸です。";
  }
}

export function buildRuleBasedLifeCounselorNote(
  input: LifeCounselorRequest,
): LifeCounselorNote {
  const highDistress = isHighDistressContext(input);
  const topicLabel = LIFE_TOPIC_LABELS[input.topic];
  const noteLine =
    input.note.length > 0
      ? `「${input.note}」という背景も踏まえて受け止めています。`
      : "言葉にしきれない部分があっても大丈夫です。";

  const acknowledgment = highDistress
    ? `${topicLabel}のことで「${input.currentWorry}」と抱えているんですね。ここまで頑張ってきたぶん、かなり疲れていて自然なことだと思います。今は答えを出さなくて大丈夫です。${noteLine}`
    : `${topicLabel}で「${input.currentWorry}」と悩んでいるんですね。それだけ真剣に考えているからこそ、頭の中がいっぱいになるのは自然なことかなと思います。${noteLine}`;

  const topicOptions: readonly LifeOption[] = (() => {
    switch (input.topic) {
      case "career":
        return [
          {
            label: "今の環境のまま、一番しんどい1業務だけ軽くする",
            merit: "収入や安心感を守りつつ、考える余白をすぐ取り戻せる",
            caution:
              "根本の物足りなさは残るため、期限を1か月ほど区切って見直す",
          },
          {
            label: "辞めずに情報収集・小さな試し行動を1つ入れる",
            merit: "大きく賭けずに「自分に合う環境か」を事実で確かめられる",
            caution: "本業と同時だと疲れやすいので週1時間以内に抑える",
          },
          {
            label: "決断を2週間先送りし、守りたい軸を3行だけ書く",
            merit: "焦りで選ぶ後悔を減らし、本当に変えたい点がはっきりする",
            caution: "見返す日だけカレンダーに1つ入れて放置を防ぐ",
          },
        ];
      case "relationships":
        return [
          {
            label: "相手の機嫌まで抱えず、連絡や距離感を1段階ゆるめる",
            merit: "関係を一気に壊さず、自分の気力の消耗をすぐ減らせる",
            caution: "冷たく見えないよう、挨拶や必要連絡だけは短く丁寧に保つ",
          },
          {
            label: "責めずに「私はこう感じた」と1つだけ小さく伝える",
            merit: "抱え込みによる爆発を防ぎ、相手の受け止め方も事実でわかる",
            caution: "疲れている夜や感情が強い直後は避けて翌朝に送る",
          },
          {
            label: "安心できる別の関係・居場所へ時間を少し移す",
            merit: "1つの人間関係への依存が下がり、気持ちが落ち着きやすい",
            caution: "いきなり全部切ろうとせず、まず割合を少し変えるだけにする",
          },
        ];
      case "future_money":
        return [
          {
            label: "毎月必ず出ていく固定費だけ1つ見直す",
            merit: "我慢の少ない見直しで、将来の安心余白が確実に積み上がる",
            caution: "暮らしの満足度まで削る極端な節約は続かないので避ける",
          },
          {
            label: "「最悪どうにかなる防衛ライン」をざっくりメモする",
            merit: "正体不明の不安が具体的な数字に変わり、頭の中が静まる",
            caution: "金融商品の判断や税務は自己判断せず専門窓口へ確認する",
          },
          {
            label: "大きな変化を避け、1週間〜1か月で試せる副軸を調べる",
            merit: "生活の土台を壊さずに、選択肢を1つ増やす感覚を持てる",
            caution: "高額な教材や短期で大きく稼げる話とは距離を置く",
          },
        ];
      case "purpose":
        return [
          {
            label: "1つに絞らず、気になることを1週間ずつ小さく試す",
            merit: "頭の中で考えるより「やったときの反応」で向き不向きがわかる",
            caution: "同時に3つ抱えると中途半端感が増えるので順番に試す",
          },
          {
            label: "増やす前に「一番エネルギーを削っている習慣」を1つ減らす",
            merit: "本当にやりたいことが浮かぶだけの余白が先に戻る",
            caution: "義務感で続けていることほど気づきにくいので紙で可視化する",
          },
          {
            label: "「昔ちょっと楽しかった瞬間」を3つだけ書き出す",
            merit: "肩書きやSNSの比較を外した、自分の素の軸を拾い直せる",
            caution: "立派な言葉にしようとせず、素朴な出来事のままでOK",
          },
        ];
      case "burnout":
        return [
          {
            label: "まず48時間だけ「やらなくていい予定」を2つ手放す",
            merit: "回復のスピードが上がり、思考の堂々巡りが止まりやすい",
            caution: "空いた時間に新しいタスクを詰め込まないこと",
          },
          {
            label: "スマホを置いて15分の散歩か睡眠30分前倒しを優先する",
            merit: "頭で解決しようとせず、体の側から回復スイッチを入れられる",
            caution: "頑張る目標にせず「できたらラッキー」くらいで扱う",
          },
          {
            label: "気力が戻るまで大きな判断をすべて保留にする",
            merit: "消耗した状態での後悔や自己否定のループを避けられる",
            caution: "つらさが続く場合は早めに身近な人や専門窓口を頼る",
          },
        ];
    }
  })();

  const options: readonly LifeOption[] = highDistress
    ? [
        {
          label: "大きな決断をいったん先送りにして休む",
          merit: "消耗した状態での後悔リスクを減らし、頭が戻るのを待てる",
          caution: "「逃げた」と自分を責めず、回復の予定として扱うこと",
        },
        {
          label: "安心できる人や専門窓口に少しだけ話す",
          merit: "1人で抱え込む重さが半分になり、視野がふっと開けやすい",
          caution: "きれいにまとめて話そうとしなくてOK",
        },
      ]
    : topicOptions;

  const tinyStep = highDistress
    ? "今日は結論を出さず、①スマホを置いて深呼吸を3回する、②少しでも楽に眠れる時間を優先する。それだけで今日は十分かなと思います。"
    : input.goal === "just_listen"
      ? "今日は無理に解決しなくて大丈夫です。今一番重く感じていることを、1行だけメモに書き出してそのまま閉じてみるくらいで十分です。"
      : input.goal === "tiny_step"
        ? "今日5分だけ、「これだけは今はやらない」を1つ紙に書いてみましょう。増やすより先に1つ手放すだけで少し軽くなります。"
        : "紙かメモに「変えたいこと」と「守りたいこと」を各2行だけ書き出してみてください。頭の外に出すだけで迷いが少し静まります。";

  const letGoBelief = highDistress
    ? "「ちゃんとしなきゃ」「今のうちに決めなきゃ」という思い込みは、いったん横に置いて大丈夫です。"
    : "「今ここで100点の正解を選ばないと取り返しがつかない」という思い込みです。あとから軌道修正できる選択肢のほうがずっと多いかなと思います。";

  const lowSleepPrefix =
    !highDistress && input.lifeEnergy === "low_sleep"
      ? "少し寝不足で気力が落ちているときは、今すぐ答えを出さず翌朝考え直すくらいでちょうどいいです。"
      : "";

  const counselorAdvice = highDistress
    ? "しんどいときに一人で抱えなくて大丈夫です。整理ノートはいつでも開けますが、まずは睡眠や食事など生活の土台を戻すこと、頼れる人や窓口を頼ることを一番にしてみてください。"
    : input.tone === "gentle_empathy"
      ? `${lowSleepPrefix}ここまで十分頑張っていると思います。焦らなくていいですし、迷う時間にもちゃんと意味があるので、今日は少しだけ肩の力を抜いて過ごしてみてください。`
      : input.tone === "encouraging_push"
        ? `${lowSleepPrefix}完璧な準備ってなかなか揃わないので、小さく試せるほうから一歩だけ動いてみるのもありかなと思います。合わなければ戻せばいいので、まずは1週間試すくらいの感覚でいきましょう。`
        : `${lowSleepPrefix}人生の選択って、正解を当てるより選んだあとで調整するほうが大事かなと思っています。今の自分にとって少し呼吸しやすいほうから一緒に整えていきましょう。`;

  return enforceSafetyNotice(
    {
      acknowledgment,
      coreValueAxis: getCoreValueAxisByTopic(input.topic),
      options,
      tinyStep,
      letGoBelief,
      counselorAdvice,
      safetyNotice: STANDARD_SAFETY_NOTICE,
    },
    input,
  );
}

export function buildSimplerLifeRequest(
  request: LifeCounselorRequest,
): LifeAdjustment | null {
  if (request.tone !== "gentle_empathy") {
    return {
      nextRequest: { ...request, tone: "gentle_empathy" },
      userLabel: "もっと優しく受け止める",
      coachIntro:
        "わかりました。アドバイスより先に、気持ちをゆっくり受け止めるトーンで整理し直しました。",
    };
  }

  if (isHighDistressContext(request)) {
    return null;
  }

  if (request.goal !== "tiny_step" && request.goal !== "just_listen") {
    return {
      nextRequest: { ...request, goal: "tiny_step" },
      userLabel: "もっと小さな一歩にする",
      coachIntro:
        "わかりました。負担をぐっと減らして、今日すぐ試せる小さな一歩に絞ってみました。",
    };
  }

  return null;
}

export function formatLifeCounselorNoteAsText(
  input: LifeCounselorRequest,
  note: LifeCounselorNote,
): string {
  const lines = [
    "【レンタルたっちゃん｜相談役の整理ノート】",
    `テーマ: ${LIFE_TOPIC_LABELS[input.topic]} / ${LIFE_LOAD_LABELS[input.emotionalLoad]}`,
    `相談: ${input.currentWorry}`,
    "",
    "■ まずは受け止め",
    note.acknowledgment,
    "",
    "■ いま大事にしたい軸",
    note.coreValueAxis,
    "",
    "■ 見えている選択肢",
    ...note.options.map(
      (opt) =>
        `- ${opt.label}\n  良い点: ${opt.merit}\n  注意点: ${opt.caution}`,
    ),
    "",
    "■ 無理なく試せる小さな一歩",
    note.tinyStep,
    "",
    "■ いったん手放していい思い込み",
    note.letGoBelief,
    "",
    "■ たっちゃんからの一言",
    note.counselorAdvice,
    "",
    note.safetyNotice,
  ];
  return lines.join("\n");
}
