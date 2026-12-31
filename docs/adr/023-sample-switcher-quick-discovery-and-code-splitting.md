# ADR-023: 全4役割サンプル切替・さくっと版発見性・テレメトリ拡張・初回バンドル分割

- ステータス: 採用（2026-12-31）
- 対象: `src/shared/shifts.ts`, `src/shared/shift-chat.ts`, `src/shared/telemetry.ts`, `src/shared/telemetry-report.ts`, `src/client/App.tsx`, `src/client/components/{WelcomeShiftGrid,QuickReplyDock,DeliverableCardShell}.tsx`, `e2e/app.spec.ts`

## 背景と課題
1. サンプルプレビューが `running-coach` 固定で、`buildSampleDeliverable` が対応済みの他3役割を初回訪問で体験できなかった。
2. 陸上コーチ詳細版が 15 問に増えたため、Welcome カードと質問1問目での「さくっと版（4〜6問）」の発見性を高める必要があった。
3. `pricingHint` に旧表記（準備中・予定）が残り、本番課金（月額 ¥480 Plus）の実態と乖離していた。
4. `sample_previewed` / `intake_depth_changed` が未計測で、既存 `pnpm telemetry:report` でサンプル閲覧やモード切替の利用度を見られなかった。
5. `App.tsx` が全サブルート・モーダル・ドロワーを静的 import していたため、クライアントバンドルが 582 kB に達していた。

## 決定
- **全4役割サンプル切替**: `QuickReplyOption` に `preview_sample`（純粋 effect）を追加し、サンプル表示中に他3役割のサンプルを AI 枠ゼロで切り替え可能にした（カード内ネスト `<button>` を避けアクセシビリティを維持）。
- **さくっと版の発見性**: 既定値は詳細版を維持（シーズンベスト・週間距離等の設計価値を損なわない）しつつ、Welcome カードに `最短N問〜`、質問1問目に1行ヒントを表示。
- **実態整合と低残回数CTA**: 全役割の `pricingHint` を現行プランに更新し、残回数1回以下のボタンを `Plus を見る（¥480/月）` に明確化。
- **テレメトリ拡張**: 既存の `scripts/telemetry-report.mjs` を活かしつつ、`sample_previewed` / `intake_depth_changed` を追加。
- **コード分割**: `PricingView` / `CheckoutSuccessView` / `DirectRequestView` / `LegalPageView` / `HistoryDrawer` / `TatchanGuideModal` を `React.lazy` + `Suspense` で遅延読み込み（モーダル/ドロワーは開いたときのみマウント）。

## 不採用案
- 初期値を `intakeDepth: "quick"` に変更する案: シーズンベスト・週間距離・曜日配分が既定でスキップされるため不採用。
- 新規テレメトリ集計スクリプトを作る案: `scripts/telemetry-report.mjs` が既に包括的な集計を備えるため、拡張のみで対応。

## 検証
- `pnpm lint` / `pnpm test` / `pnpm build`（メインチャンク < 500 kB）/ `pnpm eval` / `pnpm test:e2e`（さくっと版6問・理由別1タップ作り直し・全役割サンプル切替を含む）。
