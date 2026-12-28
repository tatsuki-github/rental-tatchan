# ログドリブン改善ガイド

`rental-tatchan` は追加インフラ（D1 / 外部 SaaS）を持たず、**Cloudflare Workers Logs** に出力される構造化 JSON ログだけで利用状況・満足度・詰まりポイントを集計し、継続改善を回せる構成にしています。

## 1. プライバシー境界（PII ゼロ設計）

`whyly-tutor` は未成年、`life-counselor` は繊細な悩みを扱うため、自由記述本文や生 IP アドレスは一切ログに記録しません。

| 記録する項目（許可リスト） | 記録しない項目（厳禁） |
| :--- | :--- |
| `event`（許可された固定イベント名） | 自由記述本文（`currentLevel`, `note`, `currentWorry`, `painPoint`, `topic`） |
| `sessionId`（タブ単位で生成し「最初から」で更新される匿名 UUID v4） | 生 IP アドレス・User-Agent・Cookie |
| `roleId` / `step` / `mode`（列挙値） | メールアドレス・氏名・端末識別子 |
| `lengthBucket`（`0` / `1-10` / `11-30` / `31-80` / `81+`） | AI レスポンス本文・エラー時の入力値 |
| `rating`（`helpful` / `needs_work`）・`reason`（固定理由コード） | 外部 URL や認証情報 |
| `latencyMs`・`highDistress`（boolean）・拒否/フォールバック理由コード |  |

`POST /api/events` は 2KB 上限・専用レート制限（60回/10分・シフト生成枠とは分離）・厳密な許可リスト検証を行い、未許可フィールドはログ出力前に破棄します。

## 2. ログの収集方法

`wrangler.jsonc` ではすでに Workers Observability（`observability.enabled: true` / `head_sampling_rate: 1`、Traces `0.1`）が有効です。

### A. リアルタイムで JSONL を保存する

```bash
pnpm exec wrangler tail --format json > /tmp/rental-tatchan-logs.jsonl
```

停止は `Ctrl + C`。`wrangler tail --format json` の生出力には Cloudflare のリクエストメタデータ（`event.request.headers` 内の IP / User-Agent / Cookie 等）が含まれるため、リポジトリ外（`/tmp` など）へ出力し、集計後は速やかに削除してください（`*.jsonl` は `.gitignore` にも登録済みです）。

### B. Cloudflare ダッシュボードでクエリする

Workers & Pages → `rental-tatchan` → **Observability / Logs** から以下で絞り込めます。

- **全クライアントイベント**: `event = "client_telemetry"`
- **生成完了（レイテンシ・AI/RB 比率）**: `event = "shift_generation_completed"`
- **AI フォールバック調査**: `event = "gemini_fallback"`
- **拒否リクエスト（413/429/400）**: `event = "shift_generation_rejected"`
- **未処理例外**: `event = "worker_unhandled_error"`

エクスポートした JSON / JSONL ファイルはそのままローカル集計 CLI に渡せます。

## 3. ローカル集計レポートの生成

```bash
# ファイル指定
pnpm telemetry:report path/to/logs.jsonl

# 標準入力からパイプ
cat path/to/logs.jsonl | pnpm telemetry:report
```

Node.js `22.19+` / `24` のネイティブ TypeScript 実行を使い、`src/shared/telemetry-report.ts` の純粋関数をそのまま呼び出して Markdown レポートを出力します。

## 4. 週次の改善ループ（シグナル → 修正箇所）

| レポートのシグナル | 確認・修正するファイル | 具体的な改善アクション |
| :--- | :--- | :--- |
| `worker_unhandled_error` が 1 件以上 | `src/worker/index.ts`・各 `*-ai.ts` | 最優先で例外原因を特定し回帰テストを追加 |
| `gemini_fallback` 率が 20% 以上 | `src/worker/gemini-client.ts`・各 `*-ai.ts` | `http_error` / `timeout` / `schema_mismatch` を切り分け、プロンプトや出力スキーマを修正 |
| `helpfulRate` が 70% 未満 | 各 `src/shared/*.ts`・`src/worker/*-ai.ts`・`src/shared/tatchan-persona.ts`・`src/shared/owner-memory.ts` | `topReasons`（`too_long`, `off_target`, `too_hard`, `tone_mismatch`, `missing_option`）に沿って文量・難易度・口調・経験メモリを調整 |
| `adjusted / generations` が 40% 以上 | 各シフトの初期ルール・プロンプト | 「もう少し軽め／やさしく／シンプル」に寄せた初回出力へ調整 |
| 特定 `step` の `customInputOpened` が多い | `src/shared/shift-chat.ts`・各シフトのプリセット定義 | 自由入力の代わりにワンタップで選べる選択肢を追加 |
| 特定 `step` の `stepBack` が多い | `src/shared/shift-chat.ts` | 質問文やチップラベルの誤解しやすい表現を整理 |
| `life-counselor` の `highDistressCount`（レポート冒頭の「高負荷検知件数」）増加 | `src/shared/life-counselor.ts` | 相談窓口の視認性・トーン保護・案内文の丁寧さを再点検 |

変更後は必ず `pnpm verify` を通し、次週の同指標で Before / After を確認します。
