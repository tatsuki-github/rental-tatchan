import type { AiUsageSummary } from "./billing.ts";
import { isBoundedNonEmptyString, isOneOf, isRecord } from "./shift-common.ts";

export const BOT_NAME = "tatchan-bot";
export const BOT_DISPLAY_NAME = "たっちゃんBot";
export const BOT_CANONICAL_ORIGIN = "https://tatchan.app";
export const MAX_BOT_QUESTION_LENGTH = 400;
export const MAX_BOT_HISTORY_MESSAGES = 8; // Up to 4 user+assistant turns
export const MAX_BOT_TURN_TEXT_LENGTH = 600;
export const MAX_BOT_ANSWER_LENGTH = 1600;
export const MAX_BOT_FOLLOW_UPS = 3;

export type BotConfidence = "high" | "medium" | "none";
export type BotSourceKind =
  | "principle"
  | "experience"
  | "constraint"
  | "knowledge";

export interface BotSourceItem {
  readonly id: string;
  readonly kind: BotSourceKind;
  readonly label: string;
  readonly content: string;
}

export interface BotConversationTurn {
  readonly role: "user" | "assistant";
  readonly text: string;
}

export interface BotChatRequest {
  readonly question: string;
  readonly history: readonly BotConversationTurn[];
}

export interface BotAnswerPayload {
  readonly answer: string;
  readonly confidence: BotConfidence;
  readonly followUpQuestions: readonly string[];
}

export interface BotChatResponse extends BotAnswerPayload {
  readonly mode: "ai" | "rule_based";
  readonly sources: readonly BotSourceItem[];
  readonly quotaExceeded?: boolean;
  readonly aiUsage?: AiUsageSummary;
  readonly generatedAt: string;
}

export const BOT_STARTER_QUESTIONS: readonly string[] = [
  "たっちゃんってどんな人で、何を大事にしている？",
  "AIや仕組み化はどんな考え方で使っている？",
  "ツールを増やさずラクにするコツを教えて",
  "ランニングや練習で意識していることは？",
  "迷ったときや行き詰まったときどう決める？",
];

export type BotStarterCategoryId =
  | "all"
  | "automation"
  | "running"
  | "study"
  | "life";

export const BOT_STARTER_CATEGORIES: readonly {
  readonly id: BotStarterCategoryId;
  readonly label: string;
  readonly questions: readonly string[];
}[] = [
  {
    id: "all",
    label: "すべて",
    questions: BOT_STARTER_QUESTIONS,
  },
  {
    id: "automation",
    label: "AI・仕組み化",
    questions: [
      "AIや仕組み化はどんな考え方で使っている？",
      "ツールを増やさずラクにするコツを教えて",
      "AIに実装を任せるときの品質の守り方は？",
      "障害や不具合が起きたときどう対応する？",
    ],
  },
  {
    id: "running",
    label: "ランニング",
    questions: [
      "ランニングや練習で意識していることは？",
      "多忙な時期のシンプルな練習構成は？",
      "痛みが消えた後の復帰はどう進める？",
      "中強度走のペースや増やし方の目安は？",
    ],
  },
  {
    id: "study",
    label: "学び",
    questions: [
      "指導のゴールや教え方で大事にしていることは？",
      "本番前の不安はどう整理する？",
      "やる気が出ないときや落ち込んだときはどう向き合う？",
    ],
  },
  {
    id: "life",
    label: "暮らし・睡眠",
    questions: [
      "迷ったときや行き詰まったときどう決める？",
      "睡眠中央時刻はどう意識する？",
      "意見が対立したときの第3の案の探し方は？",
      "生活防衛資金やお金の守りで大事にしていることは？",
    ],
  },
];

const DEFAULT_NO_INFO_FOLLOW_UPS: readonly string[] = [
  "AIや仕組み化はどんな考え方で使っている？",
  "ランニングや練習で意識していることは？",
  "たっちゃんってどんな人で、何を大事にしている？",
];

export const BOT_STARTER_CURATED_ANSWERS: Readonly<
  Record<string, BotAnswerPayload>
> = {
  "たっちゃんってどんな人で、何を大事にしている？": {
    answer:
      "熊本を拠点に、走り・教え・仕組みをつくることを続けているたっちゃんです。\n大事にしているのは大きく3つで、\n\n・人が向き合うこと自体に価値がある領域（教育・スポーツ・地域）を大切にする\n・AIや仕組み化は「人が本来のことに集中するための余白をつくる道具」として使う\n・正論を押し付けるより、選択肢を差し出して一緒に考える距離感を守る\n\n完璧な計画より、小さく試して現場の感覚で整えるスタイルです。",
    confidence: "high",
    followUpQuestions: [
      "AIや仕組み化はどんな考え方で使っている？",
      "ランニングや練習で意識していることは？",
      "迷ったときや行き詰まったときどう決める？",
    ],
  },
  "AIや仕組み化はどんな考え方で使っている？": {
    answer:
      "正直なところ、AIや仕組み化は「人の仕事を置き換える」ためじゃなく、人が本来のことに集中する余白をつくる道具として使ってます。\n\n・ツール選びから入らず、まず手作業の流れを3〜5行に分解する\n・固定費ゼロ〜最小のシンプルな構成から作って、実運用で不要な項目を削る\n・気持ちや判断が乗る連絡・相談は無理に自動化せず余白として残す\n\n全部を一気に変えるより、一番困っている1〜2人から試して広げるのが無理なく定着します。",
    confidence: "high",
    followUpQuestions: [
      "ツールを増やさずラクにするコツを教えて",
      "AIに実装を任せるときの品質の守り方は？",
      "迷ったときや行き詰まったときどう決める？",
    ],
  },
  ツールを増やさずラクにするコツを教えて: {
    answer:
      "まず新しいツールを入れる前に「今ある手作業を削れないか」から見るのが一番ラクです。\n\n・画面やシートは1か所に集め、同じ情報の転記や二重管理をなくす\n・最初から完璧に作り込まず、60〜70点で動かして使われない項目を削る\n・仕組みを使う人が迷わないよう、白黒でも読めるシンプルさを保つ\n\n「やらないこと」を1つ決めるだけでも、ツールを増やさずかなり軽くなります。",
    confidence: "high",
    followUpQuestions: [
      "AIや仕組み化はどんな考え方で使っている？",
      "忙しくなると定着しない仕組みの広げ方は？",
      "たっちゃんってどんな人で、何を大事にしている？",
    ],
  },
  "ランニングや練習で意識していることは？": {
    answer:
      "1回の追い込みより「翌週も翌月も繰り返せる強度・頻度・継続」を一番大事にしています。\n\n・練習の大半（約9割）はレースペースより遅くてよく、有酸素の土台づくりを重視\n・予定が飛んでも翌日に取り返そうとせず、元の計画に戻るか強度を1段落とす\n・痛みや違和感が出たら「まだ走れるか」より「明日も悪化せず走れるか」で止める\n\n調子の良い日ほど一気に伸ばさず、脚や腱の回復の遅さを基準に組むと長く伸び続けます。",
    confidence: "high",
    followUpQuestions: [
      "中強度走のペースや増やし方の目安は？",
      "痛みが引いたあとの復帰はどう進める？",
      "多忙な時期のシンプルな練習構成は？",
    ],
  },
  "迷ったときや行き詰まったときどう決める？": {
    answer:
      "全部を今日決めようとせず、「小さく試して戻せる案」から選ぶようにしています。\n\n・最悪うまくいかなくてもリカバリーしやすい範囲か（可逆性・撤退ライン）を先に見る\n・余力が足りないときは「やらないこと」を先に1つ決めて残りの大事な1つに絞る\n・AかBかの二択で詰まったら、双方の目的を並べて第3の選択肢を探す\n\n世間体や惰性で選んでいないかを一度立ち止まって見るだけでも、視界がかなり開けます。",
    confidence: "high",
    followUpQuestions: [
      "意見が対立したときの第3の案の探し方は？",
      "睡眠や回復はどう優先順位をつけている？",
      "たっちゃんってどんな人で、何を大事にしている？",
    ],
  },
  "AIに実装を任せるときの品質の守り方は？": {
    answer:
      "正直なところ、AIに任せすぎて細部の意図を把握しきれなくなった経験があるので、今は「テストと設計意図を先に固めてから実装を加速する」流れにしています。\n\n・まず失敗するテスト（Red）と設計意図を先に決める\n・AIの出力を目視だけで追い続けず、テストや型チェックなど自動検証に任せる\n・仕組みや壊れ方を自分の言葉で説明できる状態にしてから本番へ出す\n\n速さだけで押し切るより、納得して直せる余白を残す方が結果的にラクかなと思ってます。",
    confidence: "high",
    followUpQuestions: [
      "障害や不具合が起きたときどう対応する？",
      "ツールを増やさずラクにするコツを教えて",
      "AIや仕組み化はどんな考え方で使っている？",
    ],
  },
  "障害や不具合が起きたときどう対応する？": {
    answer:
      "原因究明と応急処置を同時にやって対応が長引いた経験から、今は「まず止血 → 落ち着いた後に恒久対策」の2段階に分けています。\n\n・最初は影響を抑える応急処置で止血する\n・突発対応では「影響度の把握 → 優先順位の合意 → 最重要1点への集中」の順で動く\n・落ち着いたあとに、人の注意に頼らず警告やバリデーションなど仕組みで再発を防ぐ\n\n「次は気をつけよう」だけで終わらせないのが一番効きますかね。",
    confidence: "high",
    followUpQuestions: [
      "AIに実装を任せるときの品質の守り方は？",
      "AIや仕組み化はどんな考え方で使っている？",
      "意見が対立したときの第3の案の探し方は？",
    ],
  },
  "多忙な時期のシンプルな練習構成は？": {
    answer:
      "時間がない時期でも、あれこれ詰め込まず「45/15＋ゆるジョグ」の2軸に絞れば走力は十分保てるかなと思ってます。\n\n・45秒疾走／15秒休息のシンプルな刺激を無理のない範囲で入れる\n・普段の日は呼吸が荒れないゆるジョグで脚を整える\n・予定が飛んだ日も翌日に取り返そうとせず、元の計画に戻るだけでOK\n\n無理にメニューを増やすより、続けられる最小構成にしておいた方が戻しやすいです。",
    confidence: "high",
    followUpQuestions: [
      "中強度走のペースや増やし方の目安は？",
      "痛みが消えた後の復帰はどう進める？",
      "ランニングや練習で意識していることは？",
    ],
  },
  "痛みが消えた後の復帰はどう進める？": {
    answer:
      "「痛みが消えた＝完治」ではない前提で、段階的に戻すようにしています。痛みが引いた直後は組織の耐性がまだ弱いんですよね。\n\n・いきなり元の距離やスピードへ戻さず、筋力・動き・負荷漸増の順で積む\n・腱や筋の違和感と、骨の痛み・強い腫れ・夜間痛は分けて考え、後者は迷わず免荷と受診を優先\n・復帰判断は「まだ走れるか」より「明日も悪化せず走れるか」で見る\n\n少し物足りないくらい慎重に戻る方が、結果的に長く走れます。",
    confidence: "high",
    followUpQuestions: [
      "多忙な時期のシンプルな練習構成は？",
      "中強度走のペースや増やし方の目安は？",
      "ランニングや練習で意識していることは？",
    ],
  },
  "中強度走のペースや増やし方の目安は？": {
    answer:
      "設定タイムに固執せず、呼吸が荒れず「翌日疲労ゼロ」で終われる余裕度を目安にしています。\n\n・ペースはマラソンペースではなく、5kmレースペース＋40〜60秒/kmを目安（夏場はさらに緩める）\n・LT走や回復ジョグと役割を混同しない\n・増やすときは2〜3週間の疲労ゼロを確認してから、10分単位で小さく伸ばす\n\n調子が良い日に一気に伸ばすより、安定してから少しずつがちょうどいい感じです。",
    confidence: "high",
    followUpQuestions: [
      "多忙な時期のシンプルな練習構成は？",
      "痛みが消えた後の復帰はどう進める？",
      "ランニングや練習で意識していることは？",
    ],
  },
  "指導のゴールや教え方で大事にしていることは？": {
    answer:
      "指導のゴールは「指導がいらなくなる自立」に置いています。答えを早く教えすぎて、本人の考える力を伸ばしにくかった反省があるからです。\n\n・正解をそのまま渡さず、一歩進める短い問いやヒントを返す\n・丸暗記より「概念理解 → 易しい例題 → 反復 → 応用」の順で積む\n・点数や速さだけでなく、周囲への配慮や工夫する姿勢を土台にする\n\n無理に押し付けず、本人が「そういう見方か」と自分で気づける余白を大事にしています。",
    confidence: "high",
    followUpQuestions: [
      "本番前の不安はどう整理する？",
      "やる気が出ないときや落ち込んだときはどう向き合う？",
      "たっちゃんってどんな人で、何を大事にしている？",
    ],
  },
  "本番前の不安はどう整理する？": {
    answer:
      "頭の中で不安を膨らませず、いったん紙に書き出して「事実と解釈」を切り分けるようにしています。\n\n・実際に起きた事実と、自分の思い込み・解釈を紙の上で分ける\n・緊張をゼロにして消そうとせず、呼吸といつものルーティンで動けるくらいに整える\n・本番前に第三者へ短く話してみる「壁打ち」で思考の穴を客観視する\n\n不安が出てくること自体は自然なので、消すよりほどいて扱うくらいで十分です。",
    confidence: "high",
    followUpQuestions: [
      "指導のゴールや教え方で大事にしていることは？",
      "やる気が出ないときや落ち込んだときはどう向き合う？",
      "迷ったときや行き詰まったときどう決める？",
    ],
  },
  "やる気が出ないときや落ち込んだときはどう向き合う？": {
    answer:
      "動けない理由を根性不足にせず、まずはその裏にある「本当の不安」を言葉にしてみるようにしています。\n\n・「失敗したら恥ずかしい」など本音を言葉にすると、一歩が少し軽くなる\n・忙しい時期や余裕がないときは、正論や高い負荷を求めても空回りしやすいので安心感と生活の土台から整える\n・悔しさや落ち込みは弱さではなく、本気度と伸びしろとして受け止める\n\n今すぐ元気に動けなくても、まず整えて小さく戻すくらいでOKですよ。",
    confidence: "high",
    followUpQuestions: [
      "本番前の不安はどう整理する？",
      "睡眠中央時刻はどう意識する？",
      "迷ったときや行き詰まったときどう決める？",
    ],
  },
  "睡眠中央時刻はどう意識する？": {
    answer:
      "休日の寝不足返済でも、「睡眠中央時刻」を大きくずらさないように意識しています。週末に昼まで寝ると体内時計が崩れやすいんですよね。\n\n・睡眠は「余った時間」ではなく、1日から先に差し引く固定枠として確保する\n・質よりまず量を優先し、寝だめはできない前提で動く\n・寝不足を戻す日は、少し早寝・少し遅起きでリズムを保つ\n\n昼寝も午後2時までに15〜20分以内で切り上げると、夜に響きにくく整いやすいです。",
    confidence: "high",
    followUpQuestions: [
      "迷ったときや行き詰まったときどう決める？",
      "生活防衛資金やお金の守りで大事にしていることは？",
      "たっちゃんってどんな人で、何を大事にしている？",
    ],
  },
  "意見が対立したときの第3の案の探し方は？": {
    answer:
      "AかBかの二択で平行線になった経験から、勝ち負けを決めず「双方の譲れない目的」を先に並べて第3の選択肢を探すようにしています。\n\n・まずは意見そのものではなく、それぞれの背景にある目的を言葉にする\n・議論が堂々巡りになったら説得合戦を続けず、確認が必要な実務条件と次の進め方へ切り替える\n・その場で即決せず一度持ち帰り、確定事項と未決定事項を分けてテキストで残す\n\n全部をその場で決め切らなくても、条件を1つずつ揃えるだけで見通しはかなり良くなります。",
    confidence: "high",
    followUpQuestions: [
      "迷ったときや行き詰まったときどう決める？",
      "生活防衛資金やお金の守りで大事にしていることは？",
      "AIや仕組み化はどんな考え方で使っている？",
    ],
  },
  "生活防衛資金やお金の守りで大事にしていることは？": {
    answer:
      "リスク資産より先に「生活防衛資金（6か月〜1年分の現金）」を別口座で分けて確保するのを土台にしています。\n\n・収入の額面や最大値で生活設計せず、手取りや税社保・空白期間まで織り込んで保守的に見る\n・固定費や生活コストをむやみに上げず、働き方や挑戦の選択肢の自由を守る\n・長期・積立・分散・低コストを原則にし、値動きに感情を振り回されないようにする\n\n個別の銘柄や売買判断は専門領域として踏み込まず、あくまで「暮らしを守る土台」の考え方として整理しています。",
    confidence: "high",
    followUpQuestions: [
      "睡眠中央時刻はどう意識する？",
      "迷ったときや行き詰まったときどう決める？",
      "意見が対立したときの第3の案の探し方は？",
    ],
  },
};

const VALID_CONFIDENCES: readonly BotConfidence[] = ["high", "medium", "none"];
const VALID_ROLES: readonly ("user" | "assistant")[] = ["user", "assistant"];

function sanitizePlainText(raw: string): string {
  const normalized = raw.replace(/\r\n?/g, "\n");
  let out = "";
  for (const ch of normalized) {
    const code = ch.charCodeAt(0);
    const isControl =
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f;
    if (!isControl) {
      out += ch;
    }
  }
  return out.trim();
}

function countChars(text: string): number {
  return Array.from(text).length;
}

function clampChars(text: string, max: number): string {
  return Array.from(text).slice(0, max).join("");
}

export function validateBotChatRequest(
  raw: unknown,
):
  | { readonly ok: true; readonly data: BotChatRequest }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["リクエストの形式が正しくありません。"] };
  }

  const question =
    typeof raw.question === "string" ? sanitizePlainText(raw.question) : "";
  const qLen = countChars(question);
  if (qLen === 0) {
    return { ok: false, errors: ["質問を入力してください。"] };
  }
  if (qLen > MAX_BOT_QUESTION_LENGTH) {
    return {
      ok: false,
      errors: [`質問は${MAX_BOT_QUESTION_LENGTH}文字以内で入力してください。`],
    };
  }

  const history: BotConversationTurn[] = [];
  if (raw.history !== undefined) {
    if (!Array.isArray(raw.history)) {
      return { ok: false, errors: ["会話履歴の形式が正しくありません。"] };
    }
    const recent = raw.history.slice(-MAX_BOT_HISTORY_MESSAGES);
    for (const item of recent) {
      if (!isRecord(item) || !isOneOf(item.role, VALID_ROLES)) {
        continue;
      }
      const text =
        typeof item.text === "string"
          ? clampChars(sanitizePlainText(item.text), MAX_BOT_TURN_TEXT_LENGTH)
          : "";
      if (text.length > 0) {
        history.push({ role: item.role, text });
      }
    }
  }

  return { ok: true, data: { question, history } };
}

export function isBotAnswerPayload(value: unknown): value is BotAnswerPayload {
  if (!isRecord(value)) {
    return false;
  }
  if (!isBoundedNonEmptyString(value.answer, MAX_BOT_ANSWER_LENGTH)) {
    return false;
  }
  if (!isOneOf(value.confidence, VALID_CONFIDENCES)) {
    return false;
  }
  if (
    !Array.isArray(value.followUpQuestions) ||
    value.followUpQuestions.length > MAX_BOT_FOLLOW_UPS
  ) {
    return false;
  }
  return value.followUpQuestions.every((item) =>
    isBoundedNonEmptyString(item, 120),
  );
}

export function buildNoInfoBotAnswer(question: string): BotAnswerPayload {
  const short = clampChars(question.trim(), 40);
  return {
    answer: `正直なところ、「${short}」については今公開しているたっちゃんの情報の中に見当たらないので、断言できないんですよね。\n推測で答えないようにしているので、別の角度（仕組み化・AI活用・ランニング・考え方や価値観など）から聞いてもらえると助かります。`,
    confidence: "none",
    followUpQuestions: DEFAULT_NO_INFO_FOLLOW_UPS,
  };
}

function normalizeMatchKey(text: string): string {
  return text
    .normalize("NFKC")
    .trim()
    .replace(/[？?。！!\s]+$/g, "");
}

function buildContentBigrams(text: string): ReadonlySet<string> {
  const clean = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s、。・「」『』（）()!?！？:：,.\-]/g, "");
  const set = new Set<string>();
  const chars = Array.from(clean);
  for (let i = 0; i < chars.length - 1; i += 1) {
    set.add(`${chars[i]}${chars[i + 1]}`);
  }
  return set;
}

function isNearDuplicateContent(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): boolean {
  if (a.size === 0 || b.size === 0) {
    return false;
  }
  let overlap = 0;
  for (const token of a) {
    if (b.has(token)) {
      overlap += 1;
    }
  }
  const union = a.size + b.size - overlap;
  return union > 0 && overlap / union >= 0.55;
}

function deduplicateSourcesForAnswer(
  sources: readonly BotSourceItem[],
  maxItems: number,
): readonly BotSourceItem[] {
  const picked: BotSourceItem[] = [];
  const pickedBigrams: ReadonlySet<string>[] = [];
  for (const item of sources) {
    const grams = buildContentBigrams(item.content);
    if (pickedBigrams.some((prev) => isNearDuplicateContent(prev, grams))) {
      continue;
    }
    picked.push(item);
    pickedBigrams.push(grams);
    if (picked.length >= maxItems) {
      break;
    }
  }
  return picked;
}

const GENERIC_SOURCE_LABELS = new Set([
  "考え方・判断軸",
  "実体験",
  "基本情報",
  "好み・スタイル",
  "大切にしている線引き",
  "エピソード",
]);

function buildDynamicFollowUps(
  picked: readonly BotSourceItem[],
  question: string,
): readonly string[] {
  const suggestions: string[] = [];
  const seen = new Set<string>();
  const normalizedQ = normalizeMatchKey(question);

  const pushUnique = (text: string) => {
    const clean = text.trim();
    if (!clean || clean.length > 60 || seen.has(clean)) {
      return;
    }
    if (normalizeMatchKey(clean) === normalizedQ) {
      return;
    }
    seen.add(clean);
    suggestions.push(clean);
  };

  const followUpOrder =
    picked.length > 1 && picked[0] ? [...picked.slice(1), picked[0]] : picked;
  for (const item of followUpOrder) {
    if (!GENERIC_SOURCE_LABELS.has(item.label) && item.label.length <= 28) {
      const quoted = item.label.includes("「")
        ? `『${item.label}』`
        : `「${item.label}」`;
      pushUnique(`${quoted}の具体例やコツも教えて`);
    }
    if (suggestions.length >= 2) {
      break;
    }
  }

  for (const fallback of DEFAULT_NO_INFO_FOLLOW_UPS) {
    if (suggestions.length >= MAX_BOT_FOLLOW_UPS) {
      break;
    }
    pushUnique(fallback);
  }
  return suggestions.slice(0, MAX_BOT_FOLLOW_UPS);
}

export interface BuildRuleBasedOptions {
  readonly topScore?: number;
}

export function buildRuleBasedBotAnswer(
  question: string,
  sources: readonly BotSourceItem[],
  options?: BuildRuleBasedOptions,
): BotAnswerPayload {
  const normalizedQ = normalizeMatchKey(question);
  for (const [starter, curated] of Object.entries(
    BOT_STARTER_CURATED_ANSWERS,
  )) {
    if (normalizeMatchKey(starter) === normalizedQ) {
      return curated;
    }
  }

  if (sources.length === 0) {
    return buildNoInfoBotAnswer(question);
  }

  const topScore = options?.topScore;
  if (typeof topScore === "number" && topScore < 2) {
    return buildNoInfoBotAnswer(question);
  }

  const top = deduplicateSourcesForAnswer(sources, 3);
  if (top.length === 0) {
    return buildNoInfoBotAnswer(question);
  }

  const [primary, ...rest] = top;
  const lines: string[] = [];
  if (primary) {
    lines.push("いちばん近い公開情報からまとめます。");
    lines.push("");
    lines.push(`■ ${primary.label}`);
    lines.push(primary.content);
  }
  if (rest.length > 0) {
    lines.push("");
    lines.push("関連するポイント：");
    for (const item of rest) {
      if (GENERIC_SOURCE_LABELS.has(item.label)) {
        lines.push(`・${item.content}`);
      } else {
        lines.push(`・${item.label}：${item.content}`);
      }
    }
  }
  lines.push("");
  lines.push(
    "※ 抜粋で返しているため、もっと具体的な話が聞きたいときは下の質問チップや「本人に直接聞く」も使えます。",
  );

  const confidence: BotConfidence =
    typeof topScore === "number"
      ? topScore >= 8
        ? "high"
        : "medium"
      : top.length >= 2
        ? "high"
        : "medium";

  return {
    answer: lines.join("\n"),
    confidence,
    followUpQuestions: buildDynamicFollowUps(top, question),
  };
}

export function isBotChatResponse(value: unknown): value is BotChatResponse {
  if (!isRecord(value)) {
    return false;
  }
  if (!isBotAnswerPayload(value)) {
    return false;
  }
  if (value.mode !== "ai" && value.mode !== "rule_based") {
    return false;
  }
  if (!Array.isArray(value.sources)) {
    return false;
  }
  return (
    typeof value.generatedAt === "string" &&
    value.sources.every(
      (s) =>
        isRecord(s) &&
        typeof s.id === "string" &&
        typeof s.label === "string" &&
        typeof s.content === "string",
    )
  );
}

export function buildBotShareUrl(origin?: string): string {
  if (!origin) {
    return `${BOT_CANONICAL_ORIGIN}/`;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return `${parsed.origin}/`;
    }
  } catch {
    // Fall back to canonical origin.
  }
  return `${BOT_CANONICAL_ORIGIN}/`;
}

export interface BotShareContext {
  readonly question?: string;
  readonly answer?: string;
  readonly confidence?: BotConfidence;
}

function truncateExcerpt(raw: string, maxChars: number): string {
  const collapsed = raw.replace(/\s+/g, " ").trim();
  const chars = Array.from(collapsed);
  if (chars.length <= maxChars) {
    return collapsed;
  }
  return `${chars.slice(0, maxChars).join("")}…`;
}

export function buildBotShareText(context?: BotShareContext): string {
  const question = context?.question?.trim() ?? "";
  const answer = context?.answer?.trim() ?? "";
  if (
    question.length > 0 &&
    answer.length > 0 &&
    context?.confidence !== "none"
  ) {
    const qExcerpt = truncateExcerpt(question, 36);
    const aExcerpt = truncateExcerpt(answer, 80);
    return `たっちゃんBotに「${qExcerpt}」と聞いてみました。\n\n「${aExcerpt}」\n\n#たっちゃんBot`;
  }
  return "たっちゃん本人の公開情報から根拠付きで答えてくれる「たっちゃんBot」を試してみました。分からないことは正直に分からないと返してくれます。 #たっちゃんBot";
}
