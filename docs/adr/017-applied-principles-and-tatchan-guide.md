# ADR-017: 適用した判断基準の可視化（根拠チップ）と「たっちゃんのトリセツ」

### Status
Accepted（2026-12-29）

### Context
`mem-v6` までで 37 件の公開判断基準・禁止トーン・全 4 シフトの Few-shot 手本を整備したが、画面上は生成された納品テキストのみが返るため、以下の 2 つの体験ギャップが残っていた。

1. **「本当にたっちゃんの思考を借りているか」が見えにくい**: どの判断基準を根拠に提案されたのかがカード上で確認できない。
2. **「頼める範囲・断る境界」を初回に把握しづらい**: 大事にしている価値観・シフト別の判断軸・引き受けない相談・データの扱いを 1 画面で確認する導線がなかった。

### Decision
1. **根拠チップ（`appliedPrinciples`）の決定論的選定と可視化（`knowledge-context.ts`, `owner-memory.ts`, `worker/index.ts`, `DeliverableCardShell.tsx`）**
   - `AppliedPrinciple`（`{ id, kind, content }`）型とゼロトラスト検証 `isAppliedPrincipleArray`（最大 3 件・`MEMORY_ID_RE`・許可 `kind`・重複排除・PII/境界タグ禁止）を共有層へ追加する。
   - `selectAppliedPrinciples` / `deriveAppliedPrinciplesForQuery` で、**公開・有効な owner メモリのみ**を対象に「クエリタグ一致数 → シフト固有優先 → `priority` → `id`」で上位 2 件を決定論的に選ぶ（private / user / superseded / PII 該当エントリは絶対に出力しない）。
   - 4 シフトの API レスポンスへオプショナル `appliedPrinciples` を付与する（既存クライアント・履歴データと完全後方互換）。キャッシュヒット時・フォールバック時も決定論的に再算出できる。
   - 納品カード下部に控えめな根拠エリアを表示し、AI 時は「今回効かせたたっちゃんの判断基準」、ルールベース時は「このシフトの基準にした判断軸」と誠実にラベル分けする。
   - 端末ローカル履歴（`history-storage.ts`）にも許可キーのみで正規化した `appliedPrinciples` を保持する。
2. **「たっちゃんのトリセツ」`<dialog>`（`TatchanGuideModal.tsx`, `WelcomeShiftGrid.tsx`, `App.tsx`）**
   - `OWNER_MEMORY_SEED` / `OWNER_MEMORY_CONTEXT_VERSION` / `TATCHAN_PERSONA` / `SHIFT_USER_MEMORY_POLICY` から主要内容を動的生成し、ドリフトを抑える（専門助言の非提供・API 送信方針の補足文のみ静的記述）。
   - 将来のシード拡充で 1200 文字予算を超過する場合は、キャッシュヒット時の再計算とプロンプト投入集合が乖離しないよう予算キャップを揃えて再計算する（現在は全 4 シフトとも予算内）。
   - ネイティブ `<dialog>`（`showModal()` / jsdom フォールバック / Escape IME ガード / 背景クリック / `inert` 解除後のフォーカス復帰）で、「価値観」「シフト別の判断基準（`<details>`）」「あえてやらないこと・守る境界」「データと仕組みの透明性」を一覧表示する。
   - モバイル `390px` ヘッダを圧迫しないよう、ヘッダは `min-h-11 min-w-11` のアイコンボタン（`sm:` 以上で「トリセツ」ラベル表示）とし、ウェルカム画面にも明示的な導線ボタンを置く。

### Consequences
- **ポジティブ**:
  - 回答の透明性・説明可能性（「たっちゃんの思考回路を借りた」実感）が高まり、Hybrid RAG Phase 2 の引用表示 UI の土台になる。
  - トリセツが `OWNER_MEMORY_SEED` と SSOT で自動同期するため、今後のメモリ更新に追随する。
- **ネガティブ / トレードオフ**:
  - 現状は公開メモリ（原則・実体験・制約）の根拠表示であり、長文記事・FAQ ドキュメント検索（BM25 / Vectorize）の引用表示は次フェーズの拡張対象とする。

### Compliance
- `src/shared/knowledge-context.test.ts`: `selectAppliedPrinciples` ランク順・private/user/PII 除外・`isAppliedPrincipleArray` 異常系。
- `src/worker/index.test.ts`: シフト API の `appliedPrinciples` 返却と `highDistress` 時の安全基準優先。
- `src/client/history-storage.test.ts`: `appliedPrinciples` 正規化保持・余分キー除去。
- `src/client/App.test.tsx`: 根拠チップ表示・トリセツ開閉・Escape フォーカス復帰・SSOT 内容検証。
- `e2e/app.spec.ts`: 実ブラウザ根拠チップ・トリセツ開閉・`390×844` ヘッダ 3 ボタン収まり。

### Notes
- 関連 ADR: [ADR-011: 拡張可能なメモリ基盤](011-extensible-memory-architecture.md), [ADR-014: 印刷/PDF 最適化と opt-in 端末ローカル相談履歴](014-print-pdf-and-opt-in-history.md)
