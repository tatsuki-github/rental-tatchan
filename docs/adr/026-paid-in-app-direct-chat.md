# ADR-026: 会話内で完結する「本人に直接相談（1回 ¥100）」の導入

- **Status**: Accepted
- **Date**: 2026-12-31

## Context
従来の「本人に直接依頼する（`/request`）」はメールアドレス入力・外部メール送受信が前提であり、ログイン不要・匿名利用を強みとするチャット体験との摩擦があった。また、AI の相談の延長線で気軽に本人へ 1 問だけ相談できる低単価導線が求められていた。

## Decision
1. **アプリ内返信ボード（メール入力ゼロ・1問1答・単発 ¥100 税込）**
   - `/direct` に選択式 3 ステップ画面を設け、Stripe Checkout（`mode: "payment"`, `submit_type: "pay"`, `unit_amount: 100`, `currency: "jpy"`）で決済する。
   - 確認コード（`DT-XXXX-XXXX`・SHA-256 ハッシュ保存）と `rt_guest` Cookie で、メールなしにアプリ内へ返信を表示する。
   - 日本の Stripe カード手数料 3.6%（固定費なし・JPY 最小 ¥50）のため、¥100 でも手数料 ¥4・手取り約 ¥96 で成立する。
2. **データ最小化と 30 日自動削除**
   - `migrations/0015_direct_tickets.sql` を追加。氏名・メール・カード情報は一切保存せず、相談本文と返信本文のみ保存し、既存 daily cron（`0 18 * * *`）で `expires_at`（作成から 30 日後）経過後に物理削除する。
   - 決済完了時のオーナー通知メールには本文を含めず、管理画面 URL のみを記載する。
3. **オーナー管理画面の保護**
   - `/admin`（`noindex, nofollow`）と `/api/admin/direct-tickets*` は `ADMIN_SECRET`（32文字以上・未設定時 `503` デフォルト拒否・SHA-256 定数時間比較）で保護する。キーはクライアントのメモリ上のみ保持する。
4. **法務・安全性ガードレール**
   - 特定商取引法に基づく開示請求・不具合連絡のため、無料の `/contact` および `/request` はフッターに維持する。
   - `life-counselor` の `isHighDistressContext` 該当時は、¥100 直接相談ボタンを表示しない。
   - `wrangler.jsonc` の `DIRECT_CHAT_ENABLED` は初期値 `"false"` とし、`ADMIN_SECRET` 設定と本番確認完了後に `"true"` へ切り替える。

## Consequences
- メールアドレス不要のまま、AI 相談の延長線上で ¥100 の本人相談が完結する。
- 1問1答スコープにより、低単価でも運用負荷の上限を維持できる。
