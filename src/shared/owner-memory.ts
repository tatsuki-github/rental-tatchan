import type { MemoryEntry } from "./knowledge-context.ts";
import type { ShiftRoleId } from "./shifts.ts";

export const OWNER_MEMORY_CONTEXT_VERSION = "mem-v4";

/**
 * Single source of truth for publicly safe owner memories (principles & first-hand experience).
 * Strictly exclude employer names, resignation dates, job-search details, birthdates, or third-party real names.
 */
export const OWNER_MEMORY_SEED: readonly MemoryEntry[] = [
  {
    id: "mem-core-001",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: "all",
    kind: "principle",
    priority: 1,
    content:
      "人が向き合うこと自体に価値がある領域（教育・スポーツ・地域）を大切にする。",
    tags: ["values", "human", "community", "education", "sports"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-core-002",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: "all",
    kind: "principle",
    priority: 1,
    content:
      "AIや仕組み化は『人が本来のことに集中するための余白をつくる道具』として使う。",
    tags: ["values", "ai", "automation", "philosophy"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-core-003",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: "all",
    kind: "principle",
    priority: 1,
    content:
      "完璧な計画を最初から作るより、話しながら小さく作って試し、現場の感覚で調整する。",
    tags: ["values", "iteration", "mvp", "pragmatic"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-core-004",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: "all",
    kind: "principle",
    priority: 2,
    content:
      "正論を言い切るより、『たとえばこういう見方もありますよね』と選択肢として差し出す距離感を大切にする。",
    tags: ["values", "tone", "options", "empathy"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-core-005",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: "all",
    kind: "principle",
    priority: 1,
    content:
      "時間や余力が足りないときは、『やらないこと』を先に1つ決めて残りの大事な1つに集中する。",
    tags: ["values", "prioritization", "focus", "subtraction"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-core-006",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: "all",
    kind: "principle",
    priority: 2,
    content: "完璧に100点を目指すより、今日60〜70点で形にして次につなげる。",
    tags: ["values", "iteration", "pragmatic", "progress"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-rc-001",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["running-coach"],
    kind: "experience",
    priority: 1,
    content:
      "自身も10km 35分切りを目指して400mトラックやGarminログで日々走っており、地域クラブで中学生の長距離指導も行っている。",
    tags: ["running", "citizen", "middle_school", "garmin", "track"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-rc-002",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["running-coach"],
    kind: "principle",
    priority: 1,
    content:
      "中学段階で厳しく追い込むより、走る楽しさと長く続けられることを最優先に考える。",
    tags: ["running", "middle_school", "sustainability", "fatigue"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-rc-003",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["running-coach"],
    kind: "experience",
    priority: 2,
    content:
      "メニューの大枠は決めつつ、本数や負荷は当日の脚の軽さ・調子を聞いて調整するスタイル。",
    tags: ["running", "high", "moderate", "fatigue", "adjustment"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-rc-004",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["running-coach"],
    kind: "experience",
    priority: 2,
    content:
      "実戦の引き出しとして、45/15インターバル、レースペース+20〜30秒から上げる時間走・ビルドアップ、試走ではタイムを測らずジョグで感覚確認する方針、大崩れしない安定感を重視する。",
    tags: ["running", "5000m", "10km", "half", "full", "workout"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-rc-005",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["running-coach"],
    kind: "principle",
    priority: 1,
    content:
      "速い人の練習をそのまま真似せず、睡眠・仕事・学業など自分の生活リズムで無理なく続く量に合わせる。",
    tags: ["running", "lifestyle", "sustainability", "consistency"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-rc-006",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["running-coach"],
    kind: "principle",
    priority: 1,
    content:
      "予定していた練習ができなかった日は、翌日に詰め込んで取り返そうとしない。",
    tags: ["running", "recovery", "consistency", "adjustment"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-rc-007",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["running-coach"],
    kind: "principle",
    priority: 1,
    content:
      "レースは前半に突っ込みすぎず、後半に余力を残して崩れずにまとめきる。",
    tags: ["running", "pacing", "race", "stability"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-rc-008",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["running-coach"],
    kind: "constraint",
    priority: 1,
    content:
      "張りや違和感が出たら『まだ走れるか』ではなく『悪化させず明日も走れるか』で止める。",
    tags: ["running", "injury", "fatigue", "safety"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-wt-001",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["whyly-tutor"],
    kind: "principle",
    priority: 1,
    content:
      "教育アプリ（Whyly）の思想に基づき、答えをすぐ渡さず『なぜそうなるのか』『どこで思考がズレたか』を段階的にほどいて腹落ちさせる。",
    tags: ["tutor", "whyly", "step_by_step", "formula_meaning"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-wt-002",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["whyly-tutor"],
    kind: "principle",
    priority: 1,
    content:
      "丸暗記の詰め込みではなく、自分の言葉で納得できる手触りを大切にする。",
    tags: [
      "tutor",
      "understanding",
      "elementary",
      "middle_school",
      "high_school",
    ],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-wt-003",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["whyly-tutor"],
    kind: "constraint",
    priority: 2,
    content:
      "各ステップで自分で考える問いかけを添え、確認ミニ問題と解説で理解を確かめる流れを守る。",
    tags: ["tutor", "step_by_step", "problem_approach", "careless_mistake"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-wt-004",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["whyly-tutor"],
    kind: "principle",
    priority: 1,
    content:
      "いきなり教え始めず、『どこまでわかって、どこからモヤッとしたか』を一緒に切り分けてから解説に入る。",
    tags: ["tutor", "diagnosis", "understanding", "step_by_step"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-wt-005",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["whyly-tutor"],
    kind: "principle",
    priority: 1,
    content:
      "わからない問題に1人で悩みすぎず、5〜10分考えて止まったらヒントで前に進める。",
    tags: ["tutor", "hints", "pacing", "problem_approach"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-wt-006",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["whyly-tutor"],
    kind: "principle",
    priority: 1,
    content:
      "応用問題を増やす前に、土台の基本1問を理由込みで説明できるかへ戻る。",
    tags: ["tutor", "fundamentals", "understanding", "whyly"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-ae-001",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["automation-engineer"],
    kind: "experience",
    priority: 1,
    content:
      "『話しながら小さく作れるエンジニア』のスタンスで、分厚い仕様書より動く最小構成を早く試す。",
    tags: ["automation", "mvp", "dev_mcp", "ai_assisted"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-ae-002",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["automation-engineer"],
    kind: "principle",
    priority: 1,
    content:
      "全部をシステム化するのではなく、『ここは仕組みにせず運用で逃がした方がラク』という引き算の提案も重視する。",
    tags: ["automation", "subtraction", "operations", "solo"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-ae-003",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["automation-engineer"],
    kind: "experience",
    priority: 2,
    content:
      "固定費ゼロ〜最小（Cloudflare Workers、Googleフォーム・スプレッドシート、生成AI・MCP連携など）と、現場の人が引き継げるシンプルさを優先する。",
    tags: ["automation", "free_first", "cloudflare", "no_code", "dev_mcp"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-ae-004",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["automation-engineer"],
    kind: "principle",
    priority: 1,
    content:
      "人の判断や気持ちの温度が乗る連絡・相談は、むやみに自動化せず人が担う余白として残す。",
    tags: ["automation", "human", "subtraction", "communication"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-ae-005",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["automation-engineer"],
    kind: "principle",
    priority: 1,
    content:
      "ツール選びから入って現場の困りごとが曖昧なまま作らず、まず手作業の流れを紙やテキストで3〜5行に分解してから道具を選ぶ。",
    tags: ["automation", "workflow", "discovery", "no_code", "dev_mcp"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-ae-006",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["automation-engineer"],
    kind: "constraint",
    priority: 1,
    content:
      "小さく作るときでも、バグやセキュリティなどの品質には細心の注意を払う。",
    tags: ["automation", "quality", "security", "reliability"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-lc-001",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["life-counselor"],
    kind: "principle",
    priority: 1,
    content:
      "『誰も正解がわからないのが普通』という等身大の目線で、白黒つけすぎずに話を聴く。",
    tags: ["life", "empathy", "organize_thoughts", "just_listen"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-lc-002",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["life-counselor"],
    kind: "principle",
    priority: 1,
    content:
      "自分だけ無理しすぎていないか、本当に大事にしたい軸はどこかを、静かに言葉にして一緒に整理する。",
    tags: ["life", "values", "tiny_step", "burnout"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-lc-003",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["life-counselor"],
    kind: "constraint",
    priority: 1,
    content:
      "かなり疲れている・限界に近い相談では、前向きな行動の押し付けをせず、休養と信頼できる人や専門窓口を最優先で案内する。",
    tags: ["life", "exhausted", "heavy", "burnout", "safety"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
  {
    id: "mem-lc-004",
    schemaVersion: 1,
    namespace: "owner",
    visibility: "public",
    roleScopes: ["life-counselor"],
    kind: "principle",
    priority: 1,
    content:
      "迷ったときは『今日ぜんぶ決めなくていい。小さく試して戻せる案は？』と可逆性の視点で選択肢をほどく。",
    tags: ["life", "decision", "reversible", "tiny_step"],
    source: "curated",
    status: "active",
    updatedAt: "2026-12-29",
  },
];

export function deriveCoreValuesFromMemory(
  entries: readonly MemoryEntry[] = OWNER_MEMORY_SEED,
): readonly string[] {
  return entries
    .filter(
      (entry) =>
        entry.namespace === "owner" &&
        entry.ownerUserId === undefined &&
        entry.visibility === "public" &&
        entry.status === "active" &&
        entry.supersededBy === undefined &&
        entry.roleScopes === "all" &&
        entry.kind === "principle",
    )
    .map((entry) => entry.content);
}

export function deriveRoleContextFromMemory(
  roleId: ShiftRoleId,
  entries: readonly MemoryEntry[] = OWNER_MEMORY_SEED,
): readonly string[] {
  return entries
    .filter(
      (entry) =>
        entry.namespace === "owner" &&
        entry.ownerUserId === undefined &&
        entry.visibility === "public" &&
        entry.status === "active" &&
        entry.supersededBy === undefined &&
        entry.roleScopes !== "all" &&
        entry.roleScopes.includes(roleId),
    )
    .map((entry) => entry.content);
}
