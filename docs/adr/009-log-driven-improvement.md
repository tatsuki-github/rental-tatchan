# ADR-009: ログドリブン改善基盤（PII ゼロ構造化ログ + 1 タップフィードバック）

- **ステータス**: Accepted
- **日付**: 2026-12-29

## コンテキスト

全 4 シフト（`running-coach` / `whyly-tutor` / `automation-engineer` / `life-counselor`）とレスポンシブ UI が稼働したため、利用中の詰まり箇所・満足度・AI フォールバック率・レイテンシを根拠として改善サイクルを回せる仕組みが必要になった。

一方で、以下の制約がある。

- `whyly-tutor` は未成年、`life-counselor` は繊細な悩みを扱うため、自由記述本文や個人識別情報（IP 等）の保存は避ける必要がある。
- 初期運用フェーズのため、D1 や外部解析 SaaS による追加インフラコスト・運用負荷は増やしたくない。

## 決定事項

1. **追加インフラゼロの構造化ログ基盤**
   - すでに `wrangler.jsonc` で有効な Cloudflare Workers Logs（`observability.enabled: true`）を保存先とし、D1 や外部解析ツールは導入しない。
   - サーバー側で `shift_generation_completed`（`roleId` / `mode` / `latencyMs` / 任意の `sessionId` / `life-counselor` の `highDistress`）と `shift_generation_rejected`（`roleId` / `reason`）を JSON 出力し、既存の `gemini_fallback` にも `roleId` を付与する。
2. **厳密な許可リスト（PII ゼロ）テレメトリ**
   - `src/shared/telemetry.ts` に `ClientTelemetryEvent` ユニオンと `validateClientTelemetryEvent` を定義し、自由記述本文・生 IP・未定義フィールドは出力前に破棄する。
   - 自由入力の利用度合いは `lengthBucket`（`0` / `1-10` / `11-30` / `31-80` / `81+`）のみ記録し、セッション相関はタブ単位で生成・「最初から」操作時にローテートするランダム UUID v4（`X-Session-Id` ヘッダー）のみで行う。
3. **`POST /api/events` の防御とレート制限分離**
   - ストリーミング読取によるペイロード上限 2KB（413、`Content-Length` 省略・偽装時も即中断）とシフト生成枠とは独立したレート制限（60 回 / 10 分、429）を設ける。
   - テレメトリ送信が相談本体の 10 回 / 10 分枠を圧迫しないようにする。
4. **1 タップフィードバック UI**
   - 各回答カード直下に `FeedbackBar`（「役に立った」/「もう少し」→ 任意理由チップ）を配置し、モバイル横向きの `QuickReplyDock` 高さに影響させない。
   - `role="log"` 内にネストした `aria-live` を置かず、自然で落ち着いたたっちゃん口調を維持する。
5. **ローカル集計 CLI（`pnpm telemetry:report`）**
   - `src/shared/telemetry-report.ts` に JSON/JSONL パーサー・指標集計・改善アクション提案の純粋関数を集約する。
   - `scripts/telemetry-report.mjs` から直接 import し（`@types/node` 追加不要）、Markdown レポートを出力する。

## トレードオフと代替案

- **D1 データベース保存（不採用）**: 任意の期間クエリやダッシュボード化には強いが、マイグレーション・保持期限管理・PII リスク管理・課金監視が必要になり初期フェーズには過剰。ログ件数が増えダッシュボード閲覧が必要になった段階で再検討する。
- **Cloudflare Analytics Engine（不採用）**: 低コストだが SQL 集計・ローカル単体テストの取り回しが重く、まず必要な週次改善ループには Workers Logs + CLI の方が変更コストと検証コストが低い。
- **`navigator.sendBeacon` 単独利用（不採用）**: テスト環境（jsdom）やヘッダー制御の扱いやすさを考慮し、`fetch(..., { keepalive: true }).catch(() => undefined)` を採用。

## 結果・検証

- 自由記述・生 IP・未許可キーがログに混入しないことを単体テスト（`telemetry.test.ts` / `index.test.ts` / `App.test.tsx`）で検証。
- `POST /api/events` の連続送信が `/api/shifts/*` のレート制限枠を消費しないことをテストで保証。
- 運用手順は `docs/guides/log-driven-improvement.md` に集約。
