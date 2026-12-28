# ADR-012: E2E 回帰ガード・セキュリティヘッダ・OGP・LLM Eval・分散レート制限

### Status
Accepted（2026-12-29）

### Context
`rental-tatchan` は全 4 シフト稼働・UI/UX 刷新（ADR-010）・Owner Memory 基盤（ADR-011）・二重スクロール不具合修正（`4b0d748`）まで完了したが、公開ポートフォリオ / 本番運用に向けて以下の 5 つのギャップが残っていた。

1. **実ブラウザレイアウト回帰ガードの欠如**: jsdom（Vitest）では `scrollHeight`・containing block・`scrollIntoView` を検証できず、今回の二重スクロール不具合が自動テストをすり抜けた。
2. **セキュリティヘッダと OGP / Favicon 未整備**: `public/`・`public/_headers`・Worker API ヘッダ・`og:*` メタタグが未設定だった。
3. **LLM 出力の定量 Eval 基盤とトークン/サイズ観測の不足**: `gemini-client.ts` は `usageMetadata`・応答バイト上限・一過性 `429/503` リトライを持たず、プロンプトやメモリ更新時の回帰を検証するゴールデンデータセットがなかった。
4. **レート制限の isolate 内限定**: `createSlidingRateLimiter` がメモリ内 `Map` のみで、エッジ拠点や再起動をまたぐ課金防御が弱かった。
5. **予防的な `.sr-only` 包含**: `App.tsx` / `QuickReplyDock.tsx` 内の `.sr-only` 親が `position: static` のままだった（直近レビュー Minor 1）。

### Decision
1. **Playwright E2E（`playwright.config.ts`, `e2e/app.spec.ts`, `.github/workflows/ci.yml`）**
   - `vite preview` 上の実ビルド（React SPA + Hono Worker / ルールベース応答）に対し、4 つの核心導線（初期表示＋OGP/favicon、`whyly-tutor` 納品〜`<details>` 展開〜フィードバック〜再生成、`life-counselor` 高負荷セーフティ、モバイル `390×844` / 短画面 `667×375`）を検証する。
   - 全テストで `scrollWidth <= innerWidth`・`scrollHeight === innerHeight`・`scrollY === 0`・`headerTop === 0`・`dockBottom === innerHeight` をアサートする `assertViewportContained` ガードを組み込み、PR CI の `e2e` ジョブで継続実行する。
2. **セキュリティヘッダ & OGP / Favicon（`public/_headers`, `public/favicon.svg`, `public/og-image.png`, `index.html`, `src/worker/index.ts`）**
   - 静的アセット側は `public/_headers` で厳格な CSP（`script-src 'self'`, `style-src 'self' 'unsafe-inline'` — 進捗バー幅のインライン style 用、`frame-ancestors 'none'` 等）・`X-Frame-Options: DENY`・`X-Content-Type-Options: nosniff`・`Referrer-Policy`・`Permissions-Policy`・`COOP`・`CORP`（`/og-image.png` と `/favicon.svg` は `cross-origin` 上書き）を付与する。
   - Worker API（`/api/*`）は Hono ミドルウェアで `default-src 'none'; frame-ancestors 'none'`・`nosniff`・`DENY`・`CORP: same-origin`・`Cache-Control: no-store` 等を全応答へ付与する。
   - `public/favicon.svg` と `1200×630` の `public/og-image.png` を配置し、`index.html` に canonical / OGP / Twitter Card メタタグを追加する。
3. **Gemini クライアント強化（`src/worker/gemini-client.ts`, `src/shared/telemetry.ts`）**
   - 応答本文に `MAX_GEMINI_RESPONSE_BYTES`（`256 KiB`）のストリーミング上限を設け、超過時は `response_too_large` で安全にフォールバックする。
   - 一過性 HTTP `429` / `503` のみ最大 1 回（`maxRetries = 1`, `retryDelayMs = 250`, AbortSignal 連携）リトライし、`400` 等は即時フォールバックする。
   - 成功時に `usageMetadata`（`promptTokens` / `outputTokens` / `totalTokens`）および許可文字検証済み `finishReason` を `gemini_call_completed` 構造化ログとして記録する（本文・API キーは非記録）。
4. **ゴールデン LLM Eval 基盤 & `mem-v2` 拡充（`src/shared/eval-cases.ts`, `src/worker/eval-runner.ts`, `src/worker/eval-runner.test.ts`, `scripts/run-evals.mjs`, `src/shared/owner-memory.ts`）**
   - 4 シフト × 5 件 = 20 件のゴールデンケース（スキーマ、高負荷セーフティ、境界タグ脱出、メモリ ACL・対象シフト記憶の実取得確認・PII/秘密鍵漏洩検査、禁止トーン）を決定論的に評価し、`pnpm verify` と `pnpm eval` の両方で検証する（任意で `GEMINI_API_KEY=... pnpm eval --live` による実 Gemini スモーク実行にも対応。`user` スコープの ACL 本体検証は `knowledge-context.test.ts` / `knowledge-provider.test.ts` が担当し、Eval は Phase 1 契約上の `userMemories` 空返却を確認する）。
   - `OWNER_MEMORY_SEED` へ既存ドメイン制約のみに基づく 2 件（`mem-wt-003`, `mem-lc-003`）を追加して `OWNER_MEMORY_CONTEXT_VERSION` を `"mem-v2"` へ更新する（実在の未確認エピソードや非公開情報は一切追加しない）。
5. **Cloudflare Workers 分散レート制限（`wrangler.jsonc`, `src/worker/index.ts`）**
   - `SHIFT_RATE_LIMITER`（`namespace_id: "49201"`, `10 / 60s`）と `EVENT_RATE_LIMITER`（`namespace_id: "49202"`, `60 / 60s`）を `wrangler.jsonc` の `ratelimits` に追加し、`pnpm cf-typegen` で型を同期する。
   - バインディング未設定時（ローカル / 単体テスト）やバインディング例外時は `rate_limiter_fallback` を記録して既存の isolate 内スライディングウィンドウ（`10 / 10m`, `60 / 10m`）へ安全にフォールバックする。
6. **予防的 `relative` 包含（`src/client/App.tsx`, `src/client/components/QuickReplyDock.tsx`）**
   - `app-backdrop`、`QuickReplyDock` の `<section>`、`.dock-options-scroll` に `relative` を付与し、将来の `.sr-only` / 絶対配置要素の脱出リスクを予防する。

### Consequences
- **ポジティブ**:
  - レイアウト崩れ・ヘッダ漏れ・プロンプト/メモリ退行・一時的な Gemini `429/503`・エッジ集中アクセスへの耐性が大幅に向上した。
  - 既存の API 契約・クライアント UI 挙動を破壊せず、Phase 2〜4（Hybrid RAG / Agentic RAG / User Memory）は引き続き YAGNI に従い先送りできている。
- **ネガティブ / トレードオフ**:
  - Cloudflare Rate Limiting binding（`simple`）は `period: 10 | 60` 秒かつロケーション単位の最終的整合（eventually consistent）であるため、厳密なグローバル日次課金上限が必要な段階では別途 Durable Objects や AI Gateway を検討する。
  - PR CI に Playwright Chromium インストールが加わるため、`e2e` ジョブの実行時間が増加する（他ジョブと並列実行）。

### Compliance
- `pnpm verify`（Biome / Vitest 21 files 114 tests / `tsc` × 3 / Vite build）
- `pnpm eval`（20 / 20 deterministic golden cases）
- `pnpm test:e2e`（Playwright Chromium 4 critical journeys + viewport containment）
- `pnpm cf-typegen`（`worker-configuration.d.ts` 同期確認）

### Alternatives
- **代替案 A（Durable Objects による厳密グローバルレート制限）**: 厳密性は高いが、現行トラフィック規模に対して実装・運用コストが過大なため不採用。
- **代替案 B（LLM-as-a-Judge を常時 CI 実行）**: API 課金・非決定性・鍵管理が重いため、まずは決定論的 Eval（20 件）を CI 必須とし、ライブ API スモークは手動 `--live` オプションに分離した。
- **代替案 C（Phase 2 Hybrid RAG を同時実装）**: データ量・実ログ蓄積・Eval 運用が先行すべきであるため ADR-011 に従い対象外。

### Notes
- 関連 ADR: [ADR-009: ログドリブン改善基盤](009-log-driven-improvement.md), [ADR-010: UI/UX 磨き込み](010-ui-ux-polish-and-shift-themes.md), [ADR-011: 拡張可能なメモリ基盤](011-extensible-memory-architecture.md)
