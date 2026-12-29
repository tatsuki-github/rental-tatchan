# ADR-018: Stripe 課金基盤（whyly 準拠）と「本人に直接依頼する」メール送信

- **ステータス**: Accepted（コード実装完了・クラウド資源/審査有効化は段階実施）
- **日付**: 2026-12-29

## コンテキスト

`rental-tatchan` に姉妹プロダクト `whyly`（`docs/adr/003-stripe-parent-billing.md`）と同等の Stripe 課金基盤を導入しつつ、「AI ではなくたっちゃん本人に直接依頼したい」ニーズをお問い合わせ専用メールアドレスへ届ける機能を追加する必要がある。一方で、以下を満たす必要がある。

1. Helpfeel ポートフォリオ審査・初回体験および `life-counselor` 高負荷時の安全窓口を課金で塞がない。
2. 厳格な CSP（`public/_headers` の `script-src 'self'`、`payment=()`）を緩和しない。
3. データベース（Cloudflare D1）およびサーバーログに PII・カード情報・問い合わせ本文を保存しない。
4. Cloudflare リソース（D1・Email Sending・Stripe 本番審査）未整備のままでも既存アプリと CI デプロイを壊さない。

## 決定

1. **ハイブリッド 2 階建て課金モデル（Option A）**
   - 無料プラン: 全 4 シフトの選択式チャット・ルールベース生成・根拠チップ・トリセツ・印刷/`.ics` を無制限提供し、Gemini AI 生成は **1 日 3 回** まで（キャッシュヒットは非消費）。超過時はエラーにせずルールベースへ自動縮退する。
   - Plus プラン（月額 `¥480` 税込・1 か月自動更新・最低期間なし）: Gemini AI 生成を **1 日 50 回** まで緩和。
   - 本人への直接依頼: Phase A はメール受付のみ（送信時点で課金不成立）。需要検証後に Phase D でスポット買い切りチケット（`mode: "payment"`）を検討する。
   - 資金決済法（前払式支払手段）の論点を避けるため、期限付き事前チャージクレジット方式は不採用。
2. **`whyly` 準拠の Workers 互換 Stripe 構成**
   - 別 Stripe アカウント（`レンタルたっちゃん`）で事業情報・明細表記・API キー・Webhook・審査を分離。
   - `Stripe.createFetchHttpClient()`、`constructEventAsync(..., Stripe.createSubtleCryptoProvider())`、API バージョン `2026-12-16.endive`固定、`items.data[0].current_period_end` 参照、Flexible Billing の `cancel_at` 判定を採用。
   - ホスト型 Checkout / Customer Portal リダイレクトのみを採用し、CSP と `payment=()` を維持。
   - `BILLING_CHECKOUT_ENABLED` フラグ（初期値 `"false"`）で段階公開・即時止血を可能とする（`POST /api/stripe/portal` は既存契約者の解約権を守るためフラグに依存しない）。
3. **ゼロ PII の D1 正本と 80bit 引き継ぎコード**
   - `migrations/0001_billing_and_direct_request.sql` に `guests` / `guest_device_tokens` / `guest_sync_codes` / `stripe_customers` / `stripe_subscriptions` / `stripe_webhook_events` / `usage_counters` / `direct_requests` を定義。
   - `direct_requests` はハッシュ化 `idempotencyKey` と種別・状態のみ保持し、氏名・メールアドレス・本文を一切保存しない。
   - HMAC 署名 `rt_guest` Cookie と 80bit `RTCH-XXXX-XXXX-XXXX-XXXX`（32 文字バイアスなし・SHA-256 保存）でログイン不要の端末引き継ぎを提供する。発行は契約顧客（`stripe_customers` / `stripe_subscriptions` 保有者）のみに限定し、無料 AI 枠は常に IP バケットで強制して Cookie 回転バイパスと D1 行肥大を防ぐ。
4. **`ContactMailer` ポート＋Cloudflare `send_email` バインディング**
   - 宛先を事前検証済みの専用メールアドレス 1 件に固定することで、Workers Free プラン（¥0・API キー不要・オープンリレー不可）で運用する。
   - 依頼者への自動返信は Phase A では行わず画面上で受付番号を表示する（将来必要になれば Resend アダプタを同ポートへ追加）。
   - `Origin` / `Sec-Fetch-Site` 検証、レート制限（3/60s・global 20/60s・日次 3/日）、ハニーポット、JSON ボディの `idempotencyKey`（ハッシュ化して D1 記録）、CRLF/制御文字除去、HTML エスケープ、10 秒タイムアウト、`life-counselor` 要配慮タグ（`[要配慮]`）＆安全窓口表示を組み込む。D1 一時障害時は IP レート制限を効かせたまま fail-open でメール送信を継続するトレードオフを採用（日次上限超過時は `'pending'` 行を削除して `idempotencyKey` を汚染しない）。
5. **SPA ルーティングと遅延ロード**
   - Vite SPA 構成を維持するため、依存ゼロの History API ルーター（`src/client/router.ts`）で `/pricing`, `/pricing/success`, `/request`, `/tokutei`, `/terms`, `/privacy`, `/contact` を提供。
   - `GET /api/stripe/subscription` は `/pricing` 表示時（および `/pricing/success` ポーリング時）のみ取得し、`/` の初期ロード負荷をゼロに保つ。

## 結果・トレードオフ

- Cloudflare D1・`send_email`・`STRIPE_*` 未設定の環境でも、既存チャット・Eval・E2E・CI デプロイが一切壊れず安全に縮退動作（`503` / 準備中表示）する。
- 本番で実運用を開始するには、① `rental-tatchan-db` 作成と `wrangler.jsonc` 追記、② `tatchan.app` の Email Sending / 宛先検証と `send_email` 追記、③ 別 Stripe アカウント作成・Secrets 投入・審査後の `BILLING_CHECKOUT_ENABLED = "true"` 切替が必要。
