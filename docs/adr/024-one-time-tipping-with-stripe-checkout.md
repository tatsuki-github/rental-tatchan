# ADR-024: Stripe Checkout（単発）による応援チップ（投げ銭）機能

- ステータス: 採用（2026-12-31）
- 対象: `migrations/0013_tip_events.sql`, `src/shared/{tipping,legal,telemetry,telemetry-report}.ts`, `src/worker/{billing-repository,billing-service,ops-alerts,index}.ts`, `src/client/{router,App}.ts(x)`, `src/client/components/{TipView,TipSuccessView,AppFooter,TatchanGuideModal,FeedbackBar,ChatMessageList}.tsx`, `wrangler.jsonc`

## 背景
既存の Stripe 本番基盤（月額 Plus 課金）を活かして、無料で続けたいユーザーや「役に立った」と感じたユーザーが気軽に単発で応援できる導線を追加する。

## 決定
- **Stripe 単発決済（`mode: "payment"` + `submit_type: "pay"`）**: 既存の `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` をそのまま利用し、追加シークレット・商品作成不要のインライン `price_data`（JPY ゼロ小数・許可リスト `¥300 / ¥500 / ¥1,000 / ¥3,000` のみ）で決済を作成する。
- **「寄付」表記の回避**: 非営利団体以外の寄付表現を避け、「応援チップ（投げ銭）・対価なし・自動更新なし・原則返金不可」として特商法・利用規約・Checkout 同意文言に統一する。
- **Zero-PII 台帳（`tip_events`）**: 氏名・メール・カード情報・自由記述本文は D1/ログ/運用通知メールに一切保存しない。ひとことは選択式タグ（`cheer_tag`）のみ。
- **独立フラグ & IDOR 対策**: `TIPPING_ENABLED` と `TIP_RATE_LIMITER` を Plus 課金から分離。`/api/stripe/tip-status` は `guest_id` が一致しない場合に完了金額を返さない。
- **倫理ガードレール**: 相談役（`life-counselor`）の `isHighDistressContext` 該当時は、投げ銭 CTA を一切表示しない。導線はフッター・トリセツ・`役に立った` 直後の1行リンクに限定する。

## 不採用案
- 自由金額入力（¥100 連打等の不正テスト決済や手数料負けリスクのため不採用）。
- 自由記述の応援メッセージ保存（PII 混入・モデレーション負荷のため不採用）。

## 検証
- `src/shared/tipping.test.ts` / `src/worker/tipping.test.ts` / `src/worker/ops-alerts.test.ts` / `src/shared/telemetry-report.test.ts` / `e2e/app.spec.ts` および `pnpm lint && pnpm test && pnpm build && pnpm eval && pnpm test:e2e`。
