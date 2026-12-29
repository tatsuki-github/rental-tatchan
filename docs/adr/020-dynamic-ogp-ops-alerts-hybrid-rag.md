# ADR-020: シフト別動的 OGP・ゼロ PII 運用通知・Cron 掃除・Phase 2 Hybrid RAG（FTS5）＋ Live Eval・依頼メニュー/横断導線

- **ステータス**: Accepted
- **日付**: 2026-12-29

## コンテキスト

ADR-018（Stripe 課金・直接依頼メール送信）と ADR-019（非 PII ファネル計測・公開安全シェア導線）により本番運用の骨格が整った。一方で、次の 5 つの改善余地が明確になった。

1. X / LINE で `/?role=<shiftId>` を共有しても、静的 `index.html` の共通 OGP 画像が表示される。
2. 初回本番課金・解約・支払い失敗をログを見に行かず検知する通知手段と、期限切れ `usage_counters` / 古いメタデータの定期削除がない。
3. 自由記述（`note` / `topic` / `painPoint` / `currentWorry`）に対する検索が列挙タグ一致に留まっており、`pnpm eval --live` の定期監視ワークフローもない。
4. `/request` に代表的な依頼メニュー・見積り目安がなく、納品後の横断シフト提案や履歴からの新規相談開始導線も弱い。
5. **公開リポジトリのメールアドレス衛生（`wrangler.jsonc`）**
   - `send_email` の `destination_address` を省略し、`CONTACT_TO_ADDRESS` を `vars` から Wrangler Secret へ移行することで、Helpfeel ポートフォリオ向けの `PUBLIC` 状態を維持したまま最新コードから個人メールアドレスを除去（Workers Free ではアカウント検証済み宛先のみ送信可能なためオープンリレー不可。将来の Workers Paid 移行時は宛先制限または Secret 運用を再点検する）。
   - ※ 過去の git コミット履歴には旧記載が残る（履歴書き換えは破壊的なため今回は不実施）。

## 決定

1. **シフト別動的 OGP（`src/shared/shift-ogp.ts` + `public/og-*.png` + `HTMLRewriter`）**
   - `wrangler.jsonc` に `assets.binding: "ASSETS"` と `run_worker_first: ["/api/*", "/"]` を設定し、CSS/JS/画像/他ルートは引き続きエッジ静的配信にバイパス。
   - `GET /?role=<validRole>` のみ Cloudflare Workers ネイティブ `HTMLRewriter` で `<title>`, `description`, `canonical`, `og:*`, `twitter:*` を 4 シフト専用メタ・`1200×630` PNG 画像（`public/og-*.png`）へ書き換える。
2. **ゼロ PII 運用メール通知（`src/worker/ops-alerts.ts`）と日次 Cron 掃除**
   - 既存 `CONTACT_EMAIL`（Workers Free 無料枠）を再利用し、`checkout.session.completed` / `customer.subscription.deleted` / `invoice.payment_failed` 同期後にステータスと時刻のみのメールを best-effort 送信（顧客メール・氏名・Stripe ID 非含有、送信失敗で Webhook を落とさない）。
   - `triggers.crons: ["0 18 * * *"]`（毎日 03:00 JST）で `cleanupExpiredOperationalRows` を実行し、期限切れ `usage_counters` と 90 日超の `stripe_webhook_events` / `direct_requests` を削除。
3. **Phase 2 Hybrid RAG（D1 FTS5 BM25 + `VectorSearchPort`）と Live Eval ワークフロー**
   - `migrations/0002_knowledge_chunks_fts.sql` と `src/shared/knowledge-corpus.ts` で、日本語 2-gram + ASCII トークンによる FTS5 検索（拡張不要）を構築。
   - `src/worker/hybrid-rag-provider.ts` は RRF（`k=60`）で語彙検索と任意の `VectorSearchPort`（将来の Cloudflare Vectorize 差し替え口）を統合し、テーブル未適用/障害時は fail-open、スコープ外・PII 含有チャンクは破棄する。
   - プリセットのみのキャッシュ対象リクエストでは D1 を読まず、自由記述がある場合のみ `createCompositeKnowledgeProvider` で統合して `<retrieved_knowledge>` に注入。
   - `.github/workflows/eval-live.yml`（手動 / 毎週月曜 08:00 JST）を追加し、`GEMINI_API_KEY` シークレット未設定時はスキップ通知で偽陽性赤化を防ぐ。
4. **依頼メニュー目安・横断シフト提案・履歴新規相談導線**
   - `/request` に 3 つの代表メニューカード（「事前相談無料・個別実施時はお見積り」と明記、既存入力を上書きしない）を追加。
   - 納品直後に `CrossShiftSuggestion`（別角度の 2 シフトへの 1 タップ切替）を表示（`life-counselor` 高負荷時は非表示）。`VALID_ROLE_SELECT_STEPS` に `"delivered"` を追加。
   - `HistoryDrawer` に「このシフトで新しく相談する」ボタンを追加（履歴に相談入力を保存しない ADR-014 方針は維持）。

## 結果・トレードオフ

- 追加コスト・外部課金サービスゼロで、SNS OGP 訴求・初回課金/失敗検知・D1 肥大防止・自由記述 RAG・週次 Live Eval をすべて本番構成へ組み込める。
- `migrations/0002_knowledge_chunks_fts.sql` は未適用でも fail-open で動作するが、実検索を有効にするには本番デプロイ前後に `pnpm db:migrate:remote` の実行が必要。
- 公開リポジトリの最新コードから個人メールアドレスを除去しつつ、`CONTACT_TO_ADDRESS` Secret で既存受信先への配送を維持できる。
