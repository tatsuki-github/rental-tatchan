# ADR-022: 選択チップ直接ジャンプ・無料サンプル表示・1タップ深掘り・AI 作成残回数表示・OGP 画像同期

- **ステータス**: Accepted
- **日付**: 2026-12-29

## コンテキスト

文言の平易化（前コミット `d648c7a`）に続き、一般ユーザーが初めて開いたときから回答後まで迷わず快適に使えるよう、次の 4 点を改善する必要があった。

1. 質問途中で前の回答を直したいとき、「1つ戻る」を連打する必要があった。
2. 6〜7 問に答える前に「どんな回答が届くか」と所要時間・無料目安が見えず、初回離脱の原因になっていた。
3. 回答後の操作が「1 方向調整（軽め／シンプル／優しく）」とやり直しに留まり、入力ゼロで次の 1 歩を聞けなかった。
4. チャット画面上で本日の AI 作成残回数が見えず、`public/og-automation-engineer.png` に旧表記（「最小構成スタック / 導入ロードマップ / AI/MCP」）が残っていた。

## 決定

1. **選択済みチップからの直接ジャンプ（`src/shared/shift-chat.ts` + `QuickReplyDock.tsx`）**
   - `jumpToIntakeStep(state, targetStep)` を追加。既存の `goBackOneStep` を差分回数だけ反復適用して、同一シフト内の過去質問へ戻す際のメッセージスライス不変条件を 100% 共有（他シフト・現在/未来ステップへの指定は no-op）。
   - `QuickReplyDock` の `summaryChips` をボタン化し、`step_back` テレメトリを既存イベントのまま再利用。
2. **「無料・約1分」目安＋ゼロ API サンプル表示（`src/shared/shifts.ts` + `src/shared/shift-samples.ts` + `WelcomeShiftGrid.tsx`）**
   - `getShiftQuickMeta(roleId)` で各カードに所要時間・問数を表示。
   - `buildSampleDeliverable(roleId)` は既存のルールベース生成関数＋`deriveAppliedPrinciplesForQuery` を再利用し、追加テキスト重複・外部 API 呼び出し・D1 読み取り・AI 枠消費をすべてゼロにした。
   - サンプル表示は `isSample: true` 付きで `delivered` 状態を流用し、`getActivePendingEffect` を `null` にして調整/深掘り・フィードバック送信・履歴保存を抑止し、`この役割で自分用に相談する` CTA を表示する。
3. **1 タップ深掘り「もう1歩だけ聞く」（`followup_deliverable`）**
   - 4 シフト各 2 個の定型フォローアップ（例: `忙しい日の短縮版にする` / `当日のアップ・補給も知りたい` / `たとえ話を増やす` / `引き継ぎ用の1分メモを作る`）を `QuickReplyOption` に追加。
   - 新規 API エンドポイントは増やさず、既存の検証済み `note`（最大 300 文字・Unicode 文字数単位で安全結合）を通じて通常生成パイプラインを再利用。適用済み項目は重複表示しない。
   - `life-counselor` 高負荷時（`isHighDistressContext`）・サンプル表示・履歴復元時は安全・整合性のため非表示。
4. **AI 作成残回数のゼロ追加クエリ表示 & OGP PNG 再生成**
   - `POST /api/shifts/*` の既存 `consumeDailyUsage` / `releaseDailyUsage` 結果から `aiUsage: { used, limit, planTier }` を任意フィールドで返す（追加 D1 リード・追加 HTTP リクエスト・既存クライアントモック破壊すべてゼロ）。
   - `DeliverableCardShell` は `isSample` / `quotaExceeded` でないときに `本日の AI 作成: あと N 回（X / Y 回）` を静かに表示（無料プランかつ残り 1 回以下のみ `料金プラン` リンクを添える）。
   - `public/og-automation-engineer.png` を平易な表記（`手作業の省力化・AI活用` / `シンプルな道具選びと3ステップの進め方` / `毎月の費用を抑えた設計`）で再生成し、実画像を目視確認。

## 結果・トレードオフ

- 外部 API 契約・DB スキーマ・テレメトリスキーマの破壊的変更なしで、途中修正・初回体験・回答後深掘り・残回数可視化・SNS OGP 整合のすべてが改善する。
- サンプル表示は現在 `running-coach` を代表として開く構成にして画面複雑さを抑えつつ、完了後の導線から他 3 シフトへもすぐ進めるようにした。
- 問題時は 1 コミット revert で安全に戻せる（Worker 側の `aiUsage` は optional フィールドのため後方互換）。
