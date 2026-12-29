# ADR-019: 課金・直接依頼・共有ファネル計測と公開安全シェア導線

- **ステータス**: Accepted
- **日付**: 2026-12-29

## コンテキスト

ADR-018 で Stripe 課金（Plus 月額 `¥480`）と「本人に直接依頼する」専用メール窓口を本番稼働させた。今後の改善判断を感覚ではなく実ログで行うには、チャット品質指標（ADR-009）に加えて **料金ページ到達 → Checkout / Portal / 引き継ぎコード → 同期完了**、**直接依頼導線**、**日次 AI 枠到達（ルールベース縮退）**、および **シフト共有クリック** の非 PII ファネル観測が必要となる。あわせて、`rental-tatchan` の各シフトへ自然に流入してもらうための共有導線を追加しつつ、特に `life-counselor` や `whyly-tutor` の相談内容が意図せず SNS へ漏れる事故を設計レベルで防ぐ必要がある。

## 決定

1. **ゼロ PII ファネルイベントの追加（`src/shared/telemetry.ts` / `telemetry-report.ts`）**
   - クライアント許可リストイベントに `pricing_viewed`, `checkout_clicked`, `portal_clicked`, `sync_code_issued`, `sync_code_restored`, `request_page_viewed`, `request_submitted`, `share_clicked`（チャネルは `native` / `copy_link` / `x` / `line` の固定 enum）を追加。
   - サーバーログの `direct_request_sent`, `stripe_checkout_synced`, および `shift_generation_completed.quotaExceeded` を `pnpm telemetry:report` に統合し、「課金・直接依頼・共有ファネル」セクションを出力。
   - 自由記述・メールアドレス・受付番号・Stripe セッション ID などの識別子は一切許可せず、未定義キーはバリデーション時に剥離する。
   - `pricing_viewed` / `request_page_viewed` は対象ルート遷移時のみ遅延送信し、`/` 初期表示時のリクエスト増をゼロに保つ。`request_submitted` は冪等リトライの `duplicate: true` を除外して水増しを防ぐ。
2. **公開安全（Public-Safe）シェア導線（`src/shared/share.ts` / `DeliverableCardShell.tsx`）**
   - 共有 URL は `/?role=<shiftId>` のみ（`http:` / `https:` 以外のオリジンは `https://rental.tatchan.app` へフォールバック）。
   - 共有文面はシフト別の固定紹介文 + `#レンタルたっちゃん` のみとし、相談入力・回答本文・安全窓口文言を一切含めない。
   - 納品カードヘッダの「共有」ボタンからインラインメニューを展開し、`URLをコピー`・`Xで共有`・`LINEで共有`・対応端末のみ `端末で共有`（Web Share API）を提供。外部リンクは `rel="noopener noreferrer"`、メニューは `print:hidden` かつ Escape キー閉じ（IME 配慮）＋フォーカス復帰に対応し、`390px` 幅でも横スクロールを生じない。
3. **ADR-018 非ブロッキング改善の回収**
   - `PricingView.tsx`: `past_due` / `unpaid` / `paused` 時に Plus カード右上のバッジを「おすすめ」ではなく「要確認」（amber）へ切替。
   - `src/worker/billing-service.ts`: `isPriceAllowed` で `expectedPriceId` 指定時に空文字の `snapshot.priceId` も拒否するよう厳格化。
   - `docs/adr/018-billing-and-direct-request.md`: 箇条書きインデント崩れを修正。

## 結果・トレードオフ

- 追加インフラ・外部アナリティクス SDK・Cookie バナー・CSP 緩和ゼロで、課金転換・直接依頼・共有のボトルネックを `pnpm telemetry:report` 1 コマンドで把握可能になった。
- 共有文面に相談内容を含めないためパーソナルな引用投稿はできないが、プライバシー事故（特に `life-counselor` / 未成年利用を含む `whyly-tutor`）を構造的に排除する。
