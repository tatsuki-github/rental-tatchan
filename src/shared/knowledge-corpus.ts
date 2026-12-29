import { stripInvisibleAndControlChars } from "./knowledge-context.ts";
import type { ShiftRoleId } from "./shifts.ts";

export interface KnowledgeCorpusEntry {
  readonly id: string;
  readonly roleScopes: readonly ShiftRoleId[];
  readonly sourceLabel: string;
  readonly content: string;
  readonly keywords: readonly string[];
  readonly updatedAt: string;
}

const DEFAULT_QUERY_MAX_TOKENS = 16;
const DEFAULT_INDEX_MAX_TOKENS = 256;
const FTS_RESERVED_WORDS = new Set(["and", "or", "not", "near"]);
const FILLER_BIGRAMS = new Set([
  "です",
  "ます",
  "した",
  "して",
  "する",
  "ない",
  "いる",
  "ある",
  "こと",
  "もの",
  "よう",
  "から",
  "まで",
  "ため",
  "より",
  "ーの",
  "のシ",
  "てい",
  "って",
]);
const ASCII_WORD_RE = /[a-z][a-z0-9]{1,31}/g;
const DIGIT_RUN_RE = /\d{2,10}/g;
const CJK_RUN_RE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{2,}/gu;

/**
 * Produces space-separated lowercase ASCII words, Japanese 2-gram bigrams, and numeric tokens
 * (prioritizing semantic words over bare numbers) so SQLite FTS5 BM25 retrieves Japanese notes
 * accurately without ICU/MeCab extensions.
 */
export function tokenizeForJapaneseSearch(
  rawText: string,
  maxTokens: number = DEFAULT_INDEX_MAX_TOKENS,
): readonly string[] {
  const normalized = stripInvisibleAndControlChars(rawText)
    .normalize("NFKC")
    .toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];

  const pushToken = (token: string) => {
    if (
      token.length < 2 ||
      token.length > 32 ||
      FTS_RESERVED_WORDS.has(token) ||
      FILLER_BIGRAMS.has(token) ||
      seen.has(token)
    ) {
      return;
    }
    seen.add(token);
    out.push(token);
  };

  for (const match of normalized.matchAll(CJK_RUN_RE)) {
    const chars = Array.from(match[0]);
    for (let i = 0; i < chars.length - 1; i += 1) {
      if (out.length >= maxTokens) return out;
      pushToken(`${chars[i]}${chars[i + 1]}`);
    }
  }

  for (const match of normalized.matchAll(ASCII_WORD_RE)) {
    if (out.length >= maxTokens) return out;
    pushToken(match[0]);
  }

  for (const match of normalized.matchAll(DIGIT_RUN_RE)) {
    if (out.length >= maxTokens) return out;
    pushToken(match[0]);
  }

  return out;
}

export function buildKnowledgeIndexTokens(entry: KnowledgeCorpusEntry): string {
  // Put curated keywords and sourceLabel first so they are always indexed ahead of prose.
  return tokenizeForJapaneseSearch(
    [...entry.keywords, entry.sourceLabel, entry.content].join(" "),
    DEFAULT_INDEX_MAX_TOKENS,
  ).join(" ");
}

export function buildSafeFtsMatchQuery(rawText: string): string | null {
  const tokens = tokenizeForJapaneseSearch(rawText, DEFAULT_QUERY_MAX_TOKENS);
  if (tokens.length === 0) {
    return null;
  }
  return tokens.map((token) => `"${token.replaceAll('"', "")}"`).join(" OR ");
}

/**
 * Publicly safe knowledge corpus curated exclusively from owner-memory principles and shift methodology.
 * Zero private details, employer names, birthdates, or unverified claims.
 */
export const KNOWLEDGE_CORPUS_SEED: readonly KnowledgeCorpusEntry[] = [
  {
    id: "chk-rc-001",
    roleScopes: ["running-coach"],
    sourceLabel: "練習調整と疲労管理",
    content:
      "予定していた練習を休んだ日は、翌日に距離や本数を取り返そうとせず、元の計画に戻るか強度を1段落とす。張りや違和感が出たら『まだ走れるか』ではなく『悪化させず明日も走れるか』で止める判断を優先する。",
    keywords: [
      "疲労",
      "張り",
      "痛み",
      "違和感",
      "休養",
      "取り返す",
      "ケガ予防",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-002",
    roleScopes: ["running-coach"],
    sourceLabel: "実戦メニューの引き出し",
    content:
      "45秒疾走/15秒リカバリーのショートインターバルや、レースペース+20〜30秒から後半に上げる時間走・ビルドアップ走を使い分ける。コース試走ではタイムを測りすぎずジョグで起伏やリズムの感覚を確認し、大崩れしない安定感を育てる。",
    keywords: [
      "インターバル",
      "45/15",
      "ビルドアップ",
      "時間走",
      "試走",
      "ペース",
      "トラック",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-003",
    roleScopes: ["running-coach"],
    sourceLabel: "中学生・生活両立の指導軸",
    content:
      "中学段階では厳しく追い込むより走る楽しさと継続を最優先にし、当日の脚の軽さや調子を聞いて本数を調整する。市民ランナーも速い人の練習をそのまま真似せず、睡眠・仕事・学業のリズムで無理なく続く量に合わせる。",
    keywords: [
      "中学生",
      "クラブ",
      "部活",
      "仕事",
      "睡眠",
      "両立",
      "市民ランナー",
      "Garmin",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-001",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "Whyly式つまずき診断",
    content:
      "いきなり教え始めず、『どこまでわかって、どこからモヤッとしたか』を切り分けてから解説に入る。応用問題で止まったら演習量を増やす前に、土台の基本1問を自分の言葉・理由込みで説明できるかへ戻る。",
    keywords: [
      "つまずき",
      "わからない",
      "応用",
      "基本",
      "基礎",
      "理由",
      "丸暗記",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-002",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "ヒントと学習ペース",
    content:
      "わからない問題に1人で抱え込みすぎず、5〜10分考えて手が止まったらヒントを見て前に進める。やる気が出るのを待たず、まずは短く1問だけ手をつけてから気持ちがついてくるのを待つ。",
    keywords: [
      "ヒント",
      "やる気",
      "集中",
      "時間",
      "テスト",
      "復習",
      "宿題",
      "苦手",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-001",
    roleScopes: ["automation-engineer"],
    sourceLabel: "引き算の仕組み化",
    content:
      "ツール選びから入らず、まず手作業の流れを紙やテキストで3〜5行に分解してから道具を選ぶ。人の判断や気持ちの温度が乗る連絡・相談はむやみに自動化せず、運用で逃がす余白として残す。",
    keywords: [
      "自動化",
      "手作業",
      "フロー",
      "自動化しない",
      "ツール選び",
      "引き算",
      "連絡",
      "運用",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-002",
    roleScopes: ["automation-engineer"],
    sourceLabel: "最小構成・低固定費",
    content:
      "固定費ゼロ〜最小（Cloudflare Workers、Googleフォーム・スプレッドシート、生成AI・MCP連携など）と、現場の人が引き継げるシンプルさを優先する。小さく作るときでもセキュリティとバグ品質には細心の注意を払い、1回実運用して使われない項目を削る。",
    keywords: [
      "無料",
      "低コスト",
      "Cloudflare",
      "スプレッドシート",
      "MCP",
      "AI",
      "引き継ぎ",
      "セキュリティ",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-001",
    roleScopes: ["life-counselor"],
    sourceLabel: "迷い・選択の整理軸",
    content:
      "大きな選択で迷ったら『今日ぜんぶ決めなくていい。小さく試して戻せる案は？』と可逆性を見る。最悪うまくいかなかったときのリカバリーのしやすさを確認し、余力が足りないときは『やらないこと』を先に1つ決める。",
    keywords: [
      "仕事",
      "転職",
      "キャリア",
      "迷い",
      "決断",
      "リスク",
      "可逆",
      "やらないこと",
      "優先順位",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-002",
    roleScopes: ["life-counselor"],
    sourceLabel: "人間関係と境界線",
    content:
      "相手の機嫌や反応まで自分の責任として抱え込まず、ほどよい境界線を引く。モヤッとした違和感はすぐ白黒つけずに少し距離を取って様子を見て、言いたいことがあるときは相手を責めずに『自分はどう感じたか』で伝える。",
    keywords: [
      "人間関係",
      "上司",
      "職場",
      "距離感",
      "境界線",
      "違和感",
      "疲れ",
      "ストレス",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-core-001",
    roleScopes: [
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
      "life-counselor",
    ],
    sourceLabel: "断り基準と専門境界",
    content:
      "『正解だけ丸投げ・考える気ゼロ』の依頼や、短期で劇的な結果を保証する過度な追い込み系とは距離を置く。医療・法律・投資など専門資格が必要な判断には踏み込まず、専門窓口や有資格者への相談を優先する。",
    keywords: [
      "丸投げ",
      "短期保証",
      "追い込み",
      "医療",
      "法律",
      "投資",
      "専門窓口",
      "断り基準",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-004",
    roleScopes: ["running-coach"],
    sourceLabel: "スランプ・失敗レース直後の向き合い方",
    content:
      "レースや練習で思う結果が出なかった直後は、すぐ原因分析や反省会に走らない。まずは『よかった点・無事完走できた点』から拾って、次へ進む気持ちの土台を整える。",
    keywords: [
      "スランプ",
      "失敗",
      "落ち込み",
      "完走",
      "悔しい",
      "反省",
      "レース後",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-003",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "暗記・広い範囲の絞り方",
    content:
      "暗記や範囲が広い単元では『全部覚えよう』と抱え込まず、テストや理解に直結するコアの2〜3個だけ先に押さえる。残りの細部はコアがつながってから足す。",
    keywords: [
      "暗記",
      "覚える",
      "範囲が広い",
      "テスト",
      "英単語",
      "社会",
      "絞り込み",
      "コア",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-003",
    roleScopes: ["automation-engineer"],
    sourceLabel: "使われない仕組みを防ぐ原則",
    content:
      "せっかく作っても凝りすぎて誰も触らなくなるのが一番の失敗。機能を増やす前に『説明1分で回るか』を基準に削り、現場が迷わず使い続けられる単純さを優先する。",
    keywords: [
      "使われない",
      "複雑",
      "凝りすぎ",
      "シンプル",
      "単純",
      "説明1分",
      "定着",
      "引き継ぎ",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-003",
    roleScopes: ["life-counselor"],
    sourceLabel: "行き詰まり時のリセット習慣",
    content:
      "頭の中が行き詰まったりモヤモヤが限界に近いときは、『今すぐ決めなくていい』と期限を先送りする。夜に答えを出そうとせず、しっかり寝て翌朝リセットした状態で考え直す。",
    keywords: [
      "行き詰まり",
      "モヤモヤ",
      "寝る",
      "睡眠",
      "翌朝",
      "先送り",
      "リセット",
      "限界",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-core-002",
    roleScopes: [
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
      "life-counselor",
    ],
    sourceLabel: "避ける伝え方と分かりやすさ",
    content:
      "根拠のないポジティブの押し付けや上から目線の正論論破を避け、専門用語やカタカナばかり並べない。相手が今日すぐ取れる具体的な1手が見える言葉で返す。",
    keywords: [
      "専門用語",
      "カタカナ",
      "説教",
      "正論",
      "押し付け",
      "分かりやすい",
      "今日やること",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-005",
    roleScopes: ["running-coach"],
    sourceLabel: "レース直前1週間の調整",
    content:
      "レース直前は不安でも練習を足し算しない。『整える期間』と割り切って、疲労を抜いた分の余裕を信じてスタートラインに立つ。",
    keywords: [
      "レース前",
      "直前",
      "テーパリング",
      "調整",
      "不安",
      "足し算",
      "疲労抜き",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-004",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "間違いの受け止め方",
    content:
      "勉強に苦手意識がある子ほど、間違えるのを恥ずかしがらせない。『どこで引っかかったか見つけるのが一番の収穫』と伝えて安心させる。",
    keywords: [
      "間違い",
      "ミス",
      "恥ずかしい",
      "嫌い",
      "自信",
      "収穫",
      "引っかかる",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-004",
    roleScopes: ["automation-engineer"],
    sourceLabel: "AI・自動化の前に疑うこと",
    content:
      "プロンプトや自動化フローを凝る前に、『そもそも本当に毎回やる価値がある仕事か』を先に疑う。なくせる作業は作らず消す。",
    keywords: [
      "プロンプト",
      "毎回",
      "価値",
      "不要",
      "やめる",
      "引き算",
      "AI活用",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-004",
    roleScopes: ["life-counselor"],
    sourceLabel: "後悔を減らす決め方",
    content:
      "選ぶ前の正解探しに時間を使いすぎず、『選んだあとを正解にしていく』つもりで決める。完璧な選択肢を探すより、納得して動ける軸を残す。",
    keywords: ["正解", "後悔", "選べない", "迷う", "決断", "納得", "選択"],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-core-003",
    roleScopes: [
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
      "life-counselor",
    ],
    sourceLabel: "コミュニケーションと進め方のペース",
    content:
      "一緒に進めるときは相手の進め方に合わせ、急がず返信のペースも無理のない範囲で整える。",
    keywords: [
      "進め方",
      "返信",
      "ペース",
      "相談",
      "連携",
      "連絡",
      "コミュニケーション",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-006",
    roleScopes: ["running-coach"],
    sourceLabel: "Garmin数値と当日感覚の使い分け",
    content:
      "ペースや心拍などの数値は目安に留める。数値と体の感覚がズレたときは、呼吸・脚の軽さなど当日の感覚を最終判断の優先に置く。",
    keywords: [
      "Garmin",
      "心拍",
      "ラップ",
      "数値",
      "データ",
      "感覚",
      "呼吸",
      "脚の軽さ",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-005",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "ケアレスミスと焦りのクセ把握",
    content:
      "ケアレスミスが続くときは『気をつける』と念じるだけでは減らない。あえて制限時間を短くして1回解き、焦ったときに出る自分のクセを先に知っておく。",
    keywords: [
      "ケアレスミス",
      "見落とし",
      "制限時間",
      "焦る",
      "クセ",
      "本番",
      "テスト対策",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-005",
    roleScopes: ["automation-engineer"],
    sourceLabel: "非エンジニア現場への定着コツ",
    content:
      "説明スライドを作るより、相手が普段触っている画面で『10秒で楽になる試作品』を先に見せる。その場で触れる変化が信頼と定着につながる。",
    keywords: [
      "非エンジニア",
      "現場",
      "導入",
      "スライド",
      "試作品",
      "プロトタイプ",
      "10秒",
      "定着",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-005",
    roleScopes: ["life-counselor"],
    sourceLabel: "踏ん張るか引くかの見極めサイン",
    content:
      "睡眠や食欲など生活の土台が崩れ始めたら、仕事や努力の議論より回復を先にする。迷うときはまず体のサインを最優先で見る。",
    keywords: [
      "食欲",
      "眠れない",
      "睡眠",
      "生活",
      "回復",
      "休む",
      "引く",
      "踏ん張る",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-007",
    roleScopes: ["running-coach"],
    sourceLabel: "週間練習の組み立て型と目標",
    content:
      "自身も10km 34分切りを目指して走っており、普段の組み立て方は中負荷のポイント練習を週2〜3回程度に抑え、つなぎは会話できるジョグで回復を優先する。",
    keywords: [
      "34分",
      "10km",
      "ポイント練習",
      "中負荷",
      "週2",
      "週3",
      "ジョグ",
      "回復",
      "週間",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-006",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "自分の言葉で定着を確認する方法",
    content:
      "解説の最後は『自分の言葉で1〜2文で説明してみて』と確認する。わかったつもりで次に進まず、言語化できるかで定着を確かめる。",
    keywords: [
      "自分の言葉",
      "説明",
      "定着",
      "言語化",
      "わかったつもり",
      "確認",
      "振り返り",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-006",
    roleScopes: ["automation-engineer"],
    sourceLabel: "提案前の入念なヒアリング",
    content:
      "ツール提案や実装に入る前に、現場の人へのヒアリングを入念に行う。表面の要望だけで作らず、本当の困りごとと運用のクセを掴んでから最小構成を決める。",
    keywords: [
      "ヒアリング",
      "聞き取り",
      "要件",
      "困りごと",
      "運用",
      "クセ",
      "事前調査",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-006",
    roleScopes: ["life-counselor"],
    sourceLabel: "堂々巡りから抜ける引き算の問い",
    content:
      "話が堂々巡りしたときは『今いちばんエネルギーを削っている1つは何？』と問いかけ、増やす前に引き算で視界を軽くする。",
    keywords: [
      "堂々巡り",
      "エネルギー",
      "削っている",
      "引き算",
      "整理",
      "疲れ",
      "しんどい",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-core-004",
    roleScopes: [
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
      "life-counselor",
    ],
    sourceLabel: "直接相談で力を発揮する関わり方",
    content:
      "本人に直接相談するときは、最初の壁打ち・論点整理、数時間〜数日で小さく動く試作1個づくり、継続的な伴走・振り返りの3つで特に力を発揮しやすい。",
    keywords: [
      "直接相談",
      "壁打ち",
      "論点整理",
      "試作",
      "プロトタイプ",
      "伴走",
      "振り返り",
      "依頼",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-008",
    roleScopes: ["running-coach"],
    sourceLabel: "継続を支える手軽な始め方",
    content:
      "練習以外の凝ったルーティンや準備にこだわりすぎず、『走れる格好ですぐ外に出る』手軽さと始めやすさを優先する。ハードルを下げて日常に組み込むことが継続につながる。",
    keywords: [
      "ルーティン",
      "習慣",
      "継続",
      "始め方",
      "手軽",
      "三日坊主",
      "準備",
      "初心者",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-007",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "最初にかける現在地確認の一言",
    content:
      "中学生が『わからない』と持ってきたときは、いきなり解説に入らず、まず『どこまではわかってて、どこから止まった？』と現在地を軽く聞くところから始める。",
    keywords: [
      "最初の一言",
      "声かけ",
      "現在地",
      "止まった",
      "わからない",
      "中学生",
      "切り分け",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-007",
    roleScopes: ["automation-engineer"],
    sourceLabel: "失敗・放置されやすい自動化の3パターン",
    content:
      "業務改善や自動化が失敗・放置されやすい典型パターンは、現場が普段使わない新しいツールを勝手に増やす、作った本人にしか直せないブラックボックス状態になる、入力側の手間が増えて元の手作業に戻る、の3つ。",
    keywords: [
      "失敗",
      "放置",
      "新ツール",
      "ブラックボックス",
      "属人化",
      "入力の手間",
      "手作業に戻る",
      "定着しない",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-007",
    roleScopes: ["life-counselor"],
    sourceLabel: "頭がパンパンなときのリセット行動",
    content:
      "頭の中がパンパンになったり落ち込んだりしたときのリセット行動として、スマホを置いて軽く走るか散歩して体を動かすことを大切にしている。",
    keywords: [
      "スマホ",
      "散歩",
      "走る",
      "体を動かす",
      "リセット",
      "リフレッシュ",
      "落ち込み",
      "パンパン",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-009",
    roleScopes: ["running-coach"],
    sourceLabel: "追い込みすぎの失敗経験と休養の割り切り",
    content:
      "自身も過去に頑張りすぎ・追い込みすぎてケガや失速を経験したことがある。だからこそ、走る気分が乗らない日や忙しい日は『完全に休む』と割り切って、罪悪感を持たないことを大切にしている。",
    keywords: [
      "ケガ",
      "故障",
      "失速",
      "失敗",
      "休む",
      "休養",
      "罪悪感",
      "やる気が出ない",
      "忙しい",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-008",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "ズレた考え方を自分で気づかせるほどき方",
    content:
      "中学生が公式や概念で混乱しているときは、すぐ正答で打ち消さず、あえて『ズレている考え方』のまま少し進めてみて、おかしい所に自分で気づいて腹落ちできるよう導く。",
    keywords: [
      "公式",
      "概念",
      "混乱",
      "ズレた",
      "勘違い",
      "矛盾",
      "気づく",
      "腹落ち",
      "Whyly",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-core-005",
    roleScopes: [
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
      "life-counselor",
    ],
    sourceLabel: "サポートしていて一番嬉しい瞬間",
    content:
      "サポートしていてやってよかったと感じるのは、①『なるほど』と腹落ちして表情が明るくなった瞬間、②『続けられそう』とハードルが下がった瞬間、③試作品や仕組みで日常の手間が減った瞬間、④モヤモヤが言葉になって安心して一息つけた瞬間。",
    keywords: [
      "嬉しい",
      "やりがい",
      "腹落ち",
      "ハードル",
      "手間を減らす",
      "安心",
      "サポート",
      "大事にしていること",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-core-006",
    roleScopes: [
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
      "life-counselor",
    ],
    sourceLabel: "日常・オフの息抜きスタイル",
    content:
      "走る・教える・つくる以外の日常の息抜きは、読書や記事、AI など新しいことを気軽に触って試してみること。学びや実験そのものを楽しんでいる。",
    keywords: [
      "息抜き",
      "趣味",
      "オフ",
      "読書",
      "記事",
      "AI",
      "新しいこと",
      "日常",
      "休日の過ごし方",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-010",
    roleScopes: ["running-coach"],
    sourceLabel: "暑さ・雨・強風など悪条件の日の練習切替",
    content:
      "夏場の暑さ・雨・強風など悪条件の日は、設定ペースに固執せず、ペース設定を落として時間や距離の消化だけに切り替える。無理に数字を追って消耗しない。",
    keywords: [
      "暑さ",
      "猛暑",
      "夏",
      "雨",
      "強風",
      "悪天候",
      "天候",
      "ペース",
      "消化",
      "時間",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-009",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "テスト前日で間に合わないときの絞り込み",
    content:
      "中学生から『明日テストなのに間に合わない』と相談されたときは、全部を浅く触ろうとせず、配点が大きい単元や得意で伸びそうな単元 1〜2 個に割り切って拾う方針を勧める。",
    keywords: [
      "テスト前日",
      "明日テスト",
      "間に合わない",
      "時間がない",
      "配点",
      "得意",
      "単元",
      "割り切り",
      "直前",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-008",
    roleScopes: ["automation-engineer"],
    sourceLabel: "AIに任せず人間が最終確認する4つの境界",
    content:
      "AI や自動化を業務に使うときでも、①事実関係・数字・出典の確認、②現場を巻き込むルール変更や優先順位の最終決定、③お金・契約・個人情報・セキュリティが絡む判断や操作、④対外的な謝罪・お断り・感情が関わる連絡の最終文面、の4つは必ず人間が最終確認する。",
    keywords: [
      "AI",
      "最終確認",
      "任せない",
      "出典",
      "事実確認",
      "ルール変更",
      "契約",
      "個人情報",
      "セキュリティ",
      "謝罪",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-008",
    roleScopes: ["life-counselor"],
    sourceLabel: "周囲と比べて焦るとき・SNSでしんどいとき",
    content:
      "周囲と自分を比べて焦るときや SNS を見てしんどくなったときは、焦り自体を無理に否定したり消そうとしたりせず、『それだけ自分も前に進みたいんだな』とまずはそのまま受け止める。",
    keywords: [
      "比べる",
      "比較",
      "焦り",
      "SNS",
      "しんどい",
      "置いていかれる",
      "受け止める",
      "自己肯定",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-core-007",
    roleScopes: [
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
      "life-counselor",
    ],
    sourceLabel: "相談の最後に添える締めのスタンス",
    content:
      "相談の最後は、一度で完璧に決め切ろうとさせず、『やってみてズレたら、また一緒に調整しましょう』という軽く構えた一言で締めくくる。",
    keywords: [
      "締め",
      "ひとこと",
      "口癖",
      "ズレたら",
      "調整",
      "やり直し",
      "気軽",
      "相談",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-011",
    roleScopes: ["running-coach"],
    sourceLabel: "繁忙期の週1回モードの割り切り",
    content:
      "仕事の繁忙期などで週1回しか走れない時期が続くときは、無理に記録を追い込まず、『まず今は走力を落とさない維持モード』と割り切って、繁忙期が明けてから記録を狙い直す方針をとる。",
    keywords: [
      "繁忙期",
      "週1",
      "維持モード",
      "維持",
      "記録",
      "忙しい",
      "走力",
      "10km",
      "割り切り",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-010",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "連立方程式の文章題を読み解く最初の一歩",
    content:
      "連立方程式の文章題など、式を立てるところで毎回止まってしまうときは、いきなり式を作らせず『文章を1文ずつ切って、合計や差を表すキーワードに線だけ引く』という読み解きから始める。",
    keywords: [
      "連立方程式",
      "文章題",
      "式を立てる",
      "止まる",
      "合計",
      "差",
      "キーワード",
      "読み解き",
      "1文ずつ",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-009",
    roleScopes: ["automation-engineer"],
    sourceLabel: "全部アプリ化したい相談への低コスト優先",
    content:
      "『スプレッドシートが限界なので全部アプリ化して自動化したい』という相談では、いきなり大掛かりな開発に入らず、まず既存シートの数式やフォーム連携の延長で済まないかを確認し、それでも足りない部分だけ最小アプリにする。",
    keywords: [
      "スプレッドシート",
      "アプリ化",
      "全部自動化",
      "限界",
      "数式",
      "フォーム連携",
      "最小アプリ",
      "低コスト",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-009",
    roleScopes: ["life-counselor"],
    sourceLabel: "やりたいことが多くて迷うときの可逆な試し方",
    content:
      "やりたいことがいくつもあって中途半端に感じ、自分が何に向いているか分からないときは、向いているかを今決め切らず、『1週間〜1か月だけ小さく試して戻せる案』で自分の反応を見る。",
    keywords: [
      "やりたいこと",
      "中途半端",
      "向いている",
      "分からない",
      "小さく試す",
      "可逆",
      "1週間",
      "1か月",
      "迷い",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-rc-012",
    roleScopes: ["running-coach"],
    sourceLabel: "レース本番で前半突っ込み失速を防ぐ体感ルール",
    content:
      "練習では走れるのにレース本番で前半突っ込んで後半失速してしまうときは、スタートから最初の2〜3kmは『遅すぎかな？』と感じるくらい抑えて入り、中盤から余裕を残して拾っていく体感ルールにする。",
    keywords: [
      "突っ込む",
      "前半",
      "後半失速",
      "失速",
      "本番",
      "抑えて入る",
      "遅すぎ",
      "中盤",
      "レース",
      "ペース配分",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-wt-011",
    roleScopes: ["whyly-tutor"],
    sourceLabel: "英語長文で訳がつながらないときの予想読み",
    content:
      "英語の長文や文法で単語は少し分かるのに訳がつながらず手が止まるときは、わからない単語を一旦スルーし、前後のつながりから『だいたいこんな話』と予想してから答え合わせして推測力を育てる。",
    keywords: [
      "英語",
      "長文",
      "文法",
      "単語",
      "訳",
      "つながらない",
      "スルー",
      "予想",
      "推測",
      "前後",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-ae-010",
    roleScopes: ["automation-engineer"],
    sourceLabel: "忙しくなると定着しない仕組みの広げ方",
    content:
      "新しい仕組みを入れても忙しくなると2週間で誰も使わなくなり元に戻るときは、全員に一気に使ってもらわず、一番困っている1〜2人だけと一緒に回して小さな成功例を作ってから広げる。",
    keywords: [
      "定着",
      "2週間",
      "元に戻る",
      "誰も使わない",
      "全員",
      "1〜2人",
      "成功例",
      "小さく広げる",
      "導入",
    ],
    updatedAt: "2026-12-29",
  },
  {
    id: "chk-lc-010",
    roleScopes: ["life-counselor"],
    sourceLabel: "不満はないのに同じ毎日でモヤモヤするとき",
    content:
      "大きな不満はないのにこのまま同じ毎日でいいのかモヤモヤして決められないときは、まず最悪うまくいかなくても戻れる範囲かを確認し、そのうえで『自分が大事にしたい軸』を1つだけ言葉にしてみる。",
    keywords: [
      "不満はない",
      "同じ毎日",
      "モヤモヤ",
      "決められない",
      "戻れる範囲",
      "リスク",
      "大事にしたい軸",
      "言葉にする",
    ],
    updatedAt: "2026-12-29",
  },
];
