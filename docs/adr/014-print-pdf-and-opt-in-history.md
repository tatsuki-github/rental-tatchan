# ADR-014: 印刷/PDF 最適化と opt-in 端末ローカル相談履歴（プライバシーファースト設計）

### Status
Accepted（2026-12-29）

### Context
`rental-tatchan` は全 4 シフト・UI/UX（ADR-010）・Owner Memory（ADR-011）・E2E/セキュリティ/Eval（ADR-012）・大量アクセス耐性（ADR-013）まで整備できたが、実用アプリとして継続利用するうえで以下の 2 つの体験ギャップがあった。

1. **回答が画面を閉じると消える**: テキストコピー以外に「見返す」手段がなく、特に繰り返し参照したい陸上メニューや仕組み化メモの定着率が下がる。
2. **紙・PDF 保存時の崩れ**: `h-dvh overflow-hidden` とチャット UI のクロームがそのまま印刷され、複数ページのメニューや家庭教師の折りたたみ解説（`<details>`）が切れてしまう。

併せて、ADR-013 でログ出力に追加した `cacheStatus` / `degradedReason` および `gemini_call_completed` トークン数が `telemetry-report.ts` で未集計だったため、実ログから `mem-v3` へ繋ぐ観測ループも補強する。

### Decision
1. **印刷 / PDF 最適化（`src/client/index.css`, `DeliverableCardShell.tsx`, `ChatMessageList.tsx`, `App.tsx`）**
   - `@media print` で `html` / `body` / `.app-backdrop` / `.chat-scroll` の高さ・overflow 制約を解除し、`header`・`QuickReplyDock`・`FeedbackBar`・`"↓ 最新へ"` ピル・カード内操作ボタンを非表示化する。
   - 各納品カードに `"印刷 / PDF"` ボタンを配置し、押下時は `data-print-mode="single"` + `data-print-target="true"` で対象カードのみを単独印刷し、カード内の閉じた `<details>`（家庭教師のヒント・答えと解説）を一時的に展開して `afterprint` で復元する。
   - **印刷専用ヘッダ・改ページ保護・白黒印刷フォールバック**: 印刷専用ヘッダ（`レンタルたっちゃん` / `rental.tatchan.app`）、`print-color-adjust: exact`、白文字バッジ・強度バーへの `print:border` / `print:text-slate-900` フォールバック、項目単位（`li` / `aside` / `section > div`）の `break-inside: avoid` を適用する。
2. **opt-in 端末ローカル相談履歴（`src/client/history-storage.ts`, `src/client/components/HistoryDrawer.tsx`, `src/shared/shift-chat.ts`）**
   - **初期値オフ（opt-in）**: `localStorage`（`rental_tatchan_history_enabled_v1` / `rental_tatchan_history_v1`）のみに保存し、サーバー・外部へは一切送信しない。
   - **保存対象ポリシーの統一（SSOT）**: `SHIFT_USER_MEMORY_POLICY` と同じ基準で、`running-coach` / `automation-engineer`（`"opt_in"`）のみ保存対象とし、未成年利用を含む `whyly-tutor` と繊細な相談を扱う `life-counselor`（`"disabled"`）は自動保存しない。
   - **最小データ保持 & ゼロトラスト読取検証**: 元の入力オブジェクト（`request`）は保存せず、検証済みの納品書レスポンス（最新順・最大 20 件、超過時は古い項目から削除）のみ保存する。ただし生成本文に反映されたメモや困りごとはレスポンス内に含まれ得るため、ドロワー上で明示的に案内する。読取時は許可キーのみを再構築した正規化オブジェクトで `isRunningCoachPlan` / `isAutomationBlueprint` 等を再検証し、余分なキー・破損・改ざん・`localStorage` 例外は fail-closed で安全に扱う。
   - **復元時の整合性**: 履歴から復元した納品書には `restoredFromHistory: true` を付与し、コピー時の架空 `条件:` / `困りごと:` 行出力と、架空デフォルト値を使った再調整 API 呼出を抑止する。
   - ヘッダの `"履歴"` ボタンからネイティブ `<dialog>` ドロワー（`showModal()`）を開き、スイッチ切替・過去回答の復元（`restoreSavedDeliverable`）・1 件削除・1 タップ全削除を操作できる（`Esc` 閉じ＋`inert` 解除後のフォーカス復帰、共有端末向け注意書き・保存エラー通知付き）。
3. **実ログ改善ループの集計拡充（`src/shared/telemetry-report.ts`）**
   - 既存の許可リスト設計（ADR-009）を維持しつつ、`cacheStatus` / `degradedReason` 内訳および `gemini_call_completed` のトークン合計（入力/出力/合計）を Markdown レポートへ追加する。
   - なお `mem-v3` の一次体験エピソード追加は、実運用ログの蓄積とご本人の公開可否確認を経た次ステップとし、未確認の架空データは一切投入しない。

### Consequences
- **ポジティブ**:
  - 陸上メニュー・解説シートを紙/PDF に美しく残せるようになり、オンにした利用者だけはリピート閲覧も快適になる。
  - 未成年・繊細相談のデータおよび元の `request` オブジェクトを端末に残さないため、プライバシーリスクを抑えられる（生成本文に反映されたメモや困りごとの扱いはドロワー上で明示）。
  - `pnpm telemetry:report` でキャッシュ効果・負荷制御・トークンコストまで一望でき、`mem-v3` への改善サイクルが加速する。
- **ネガティブ / トレードオフ**:
  - 履歴はブラウザ/端末単位のため別端末同期はできない（アカウント・サーバー保存は AuthN 導入後の Phase 4 で検討）。

### Compliance
- `src/client/history-storage.test.ts`: 初期オフ・対象外 2 シフト除外・元 `request` 非保存・余分キー除去・20 件上限・破損/例外耐性。
- `src/client/App.test.tsx`: 履歴ドロワー操作・`Esc` フォーカス復帰・`whyly-tutor` 非保存・復元・全削除・`window.print()` 呼出。
- `src/shared/telemetry-report.test.ts`: `cacheStatus` / `degradedReason` / トークン合計集計。
- `e2e/app.spec.ts`: リロード跨ぎ履歴復元 + `emulateMedia({ media: "print" })` での印刷レイアウト確認。

### Notes
- 関連 ADR: [ADR-009: ログドリブン改善基盤](009-log-driven-improvement.md), [ADR-011: 拡張可能なメモリ基盤](011-extensible-memory-architecture.md), [ADR-013: 大量アクセス耐性](013-high-traffic-resilience.md)
