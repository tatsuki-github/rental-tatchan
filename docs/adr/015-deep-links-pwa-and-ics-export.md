# ADR-015: シフト別ディープリンク（`?role=`）・PWA マニフェスト・`.ics` カレンダー出力

### Status
Accepted（2026-12-29）

### Context
ADR-014 までで印刷/PDF・opt-in 端末ローカル履歴・大量アクセス耐性・セキュリティ基盤まで整備できたが、日常利用と外部導線（SNS・ポートフォリオ・スマホ起動）の観点で以下の 3 つの小さな摩擦が残っていた。

1. **特定シフトへ直接誘導できない**: X やポートフォリオから「陸上コーチ」「仕組み化担当」を直接開く URL パラメータがなかった。
2. **ホーム画面起動に対応していない**: `public/` に Web App Manifest と PNG アプリアイコンがなく、スマホのホーム画面追加やショートカット起動に最適化されていなかった。
3. **週間メニューが行動ツールに渡らない**: 陸上コーチの 7 日間メニューをカレンダーアプリへ取り込む導線がなかった。

### Decision
サーバー API・`wrangler.jsonc`・CI 構成を一切変更せず、静的アセットとクライアント/共有の純粋関数のみで以下を実装する。

1. **シフト別ディープリンク（`src/shared/shift-chat.ts`, `src/client/App.tsx`）**
   - `resolveInitialRoleFromSearch(search, roles)` で `?role=` が単一かつ実在する `ShiftRoleId` のときのみ初期遷移先として採用する（未知値・空・重複パラメータは安全に無視して通常画面を表示）。
   - 画面遷移（シフト選択・切替・リセット・履歴復元）に応じて `buildUrlWithRole` + `window.history.replaceState` で `?role=` のみを同期する（他のクエリパラメータやハッシュは保持し、例外は握りつぶしてクラッシュを防ぐ）。
   - リンクプレビューボットやリロードによる水増しを防ぐため、ディープリンク初期表示時は `role_selected` テレメトリを自動発火しない。
2. **PWA マニフェスト & アプリアイコン（`public/manifest.webmanifest`, `public/icon-*.png`, `public/apple-touch-icon.png`, `index.html`, `public/_headers`）**
   - `display: "standalone"`、4 シフトの `shortcuts`（`/?role=...`）、192/512/maskable/180 PNG アイコンを追加。
   - **Service Worker は意図的に不採用**: オフラインキャッシュ起因の古いバンドル残留・更新不全・CSP 複雑化を避け、manifest + PNG アイコンのみで低リスクにホーム画面起動を実現する。
   - `public/_headers` に `/manifest.webmanifest`（`application/manifest+json; charset=utf-8`）とアイコン類のキャッシュ・`Cross-Origin-Resource-Policy: cross-origin` を設定。
3. **陸上コーチ `.ics` カレンダー出力（`src/shared/calendar-ics.ts`, `src/client/calendar-download.ts`, `DeliverableCardShell.tsx`, `PlanDeliverableCard.tsx`）**
   - RFC 5545 準拠の終日イベント（`VALUE=DATE`・排他的翌日 `DTEND`・`CRLF`・UTF-8 75 オクテット非分割折り返し・テキストエスケープ・制御文字除去・`UID` 重複防止）を純粋関数で生成。
   - 曜日ラベルを「本日が月曜なら本日、それ以外は次の月曜」起算で割り当て、AI 出力の重複・変則ラベルも衝突せず配置する。
   - 元の `request` オブジェクトは一切参照せず、`plan` のみから生成する（履歴復元後のカードでも正しく動作）。
   - `URL.createObjectURL` 後の `revokeObjectURL` は Safari / Firefox での空ファイル化を防ぐため 1 秒遅延させる。

### Consequences
- **ポジティブ**:
  - SNS やポートフォリオから特定シフトへ 1 タップ着地でき、ホーム画面ショートカットからも即起動できる。
  - 陸上メニューがスマホの標準カレンダー（Google / Apple / Outlook 等）へサーバー保存なし・PII ゼロで取り込める。
  - サーバー変更ゼロのためデプロイリスクが最小。
- **ネガティブ / トレードオフ**:
  - Service Worker を持たないため完全オフライン起動は非対応（必要になった段階で更新通知 UX とセットで別途判断）。

### Compliance
- `src/shared/calendar-ics.test.ts`: 月曜起算・年跨ぎ・エスケープ・CRLF インジェクション防止・UTF-8 75 オクテット非分割折り返し・重複/変則曜日ラベル。
- `src/shared/shift-chat.test.ts`: `resolveInitialRoleFromSearch` / `buildUrlWithRole` / `createInitialChatState` の正常系・異常系。
- `src/client/App.test.tsx`: `?role=` 初期遷移・不正値フォールバック・URL 同期・`.ics` ダウンロード呼出（他シフト非表示）。
- `e2e/app.spec.ts`: 実ブラウザ `/?role=running-coach` ディープリンク + リセット解除 + `.ics` ダウンロードイベント + `/manifest.webmanifest` & PNG アイコン配信確認。

### Notes
- 関連 ADR: [ADR-013: 大量アクセス耐性](013-high-traffic-resilience.md), [ADR-014: 印刷/PDF 最適化と opt-in 端末ローカル相談履歴](014-print-pdf-and-opt-in-history.md)
