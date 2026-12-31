# ADR-025: 30日パス（買い切り）・深掘りフォローアップ・直接依頼目安価格・発信キット

- ステータス: 採用（2026-12-31）
- 対象: `migrations/0014_plus_passes.sql`, `src/shared/{billing,direct-request,legal,shift-chat}.ts`, `src/worker/{billing-repository,billing-service,ops-alerts,index,d1-test-helper}.ts`, `src/client/components/{DirectRequestView,PricingView}.tsx`, `docs/guides/launch-playbook.md`

## 背景
月額 ¥480 Plus と投げ銭（`/tip`）公開後、「無料（1日3回）で足りる」「サブスクの解約忘れが不安」「`/request` の相場が分からない」「1役割ずつ最初の10人へ届ける切り口がない」という4つの収益化ボトルネックを解消する。

## 決定
1. **買い切り 30日パス（¥480 税込・自動更新なし）**: `mode: "payment"` を横展開し、`plus_passes` テーブル（Zero-PII）に有効期限を保存。`getGuestPlanTier` / `getStoredSubscriptionSummary` は有効なサブスク **OR** 未期限切れパスで `"plus"` と判定するため、期限切れ時は cron 待ち不要で自動的に `free` へ戻る。再購入時は既存期限から +30 日延長。
2. **Plus の価値を「回数」から「深掘り・継続」へ訴求**: 既存無料機能を塞がず、1タップ深掘りフォローアップ（陸上 `4週間の見通しにする`、家庭教師 `類題をもう1問ほしい`、仕組み化 `シートの列設計まで書く`）を追加し、納得いくまで回せる体験として Plus / 30日パスを案内。
3. **`/request` に具体例を追加（料金目安は非表示）**: 料金は記載せず「事前相談無料・個別実施時はお見積り」を維持し、依頼イメージの具体例1行のみ表示。
4. **1役割・1URL 発信キット**: `docs/guides/launch-playbook.md` に全4役割の直リンクと投稿文テンプレート・計測確認項目を整備。

## 検証
- `src/worker/pass.test.ts` を追加し、`pnpm lint && pnpm test && pnpm build && pnpm eval && pnpm test:e2e` をすべて通過。
