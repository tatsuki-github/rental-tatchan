# ADR-028: たっちゃんBot 専用 Eval・引用シェア・匿名計測・実体験エピソード拡充・旧 API 整理

- ステータス: 承認済み（実装完了）
- 日付: 2027-01-02
- 関連 ADR: ADR-019, ADR-027

## 背景

`tatchan-bot`（https://tatchan.app）へのピボットと UI 整理後も、以下の 4 点が残っていた。

1. `pnpm eval` が旧 4 シフト向けの 28 件のみで、`tatchan-bot` / `/api/chat` の自動評価が 0 件だった。
2. 共有ボタンが定型文＋トップ URL のみで回答内容を引用できず、`/api/chat` に会話本文を保存しない匿名イベント計測もなかった。
3. 実体験エピソードが 9 件（全体 239 件）にとどまり、`billing.ts` に旧表現（「AI での個別作成」）、`public/og-tatchan-bot.png` に古い件数表記（「230件」）が残っていた。
4. 旧 4 シフト向け API（`/api/shifts*`・`/api/contact`）・旧 `/?role=` OGP 書き換え・旧 `public/og-*.png` 5 枚が Worker 内に残っていた（`src/worker/index.ts` が 3,444 行）。

## 決定

1. **実 FTS5 駆動の `たっちゃんBot` 専用 Eval（14 ケース）を追加**
   - `scripts/run-evals.mjs` 内で `node:sqlite` のインメモリ FTS5 テーブルを `KNOWLEDGE_CORPUS_SEED` から構築し、`retrieveTatchanBotContext` と `buildRuleBasedBotAnswer` をそのまま検証する（`src/worker/` 側には Node 依存を持ち込まない）。
   - 初回実行・独立レビューで発見した 2 件の検索バグを修正:
     - `CONCEPT_TAG_HINTS` の `/教え/` が「〜を教えて」に誤反応して unrelated 質問へ `mem-wt-*` を 6 件混入させていた問題 → `/教え(?!て(?:$|[\s。、！？!?]|ほし|くれ|くだ))/` へ修正（「教えている／教えてあげる」は維持）。
     - 長い無関係・インジェクション文内の偶発的 2-gram 1 件一致（例: 「出力」）で誤ヒットする問題 → `tokens.length >= 4 && primaryTokenHits === 1 && !hasDomainMatch` かつフレーズ一致なしの候補を除外（駅伝・昼寝などのドメイン一致クエリは救済）。
2. **引用シェアと会話本文ゼロ保存の匿名イベント計測を追加**
   - `buildBotShareText({ question, answer, confidence })` で質問・回答の短い抜粋と `#たっちゃんBot` を共有（URL には質問本文を含めない）。
   - `src/shared/telemetry.ts` / `telemetry-report.ts` に `bot_starter_clicked` / `bot_chat_completed` / `bot_share_clicked` / `bot_direct_cta_clicked` を追加し、Worker `/api/chat` でも本文を含まない構造化ログ `bot_chat_completed` を出力。
3. **本人確認済み実体験エピソード 5 件追加＋文言・OGP 更新**
   - ユーザー選択で確認した 5 件（`chk-rc-064`, `chk-rc-065`, `chk-ae-049`, `chk-ae-050`, `chk-core-044`）を `knowledge-corpus.ts` と forward-only `migrations/0018_knowledge_chunks_v13_episodes.sql` に追加（合計 244 件）。睡眠不足のエピソードは既存 `chk-lc-041` と重複するため追加せず整理。
   - `billing.ts` の「AI での個別作成」を「AI での自然な回答」へ統一。
   - `public/og-tatchan-bot.png` を「200件超」の永続表現へ更新。
4. **旧 API・旧 OGP 画像の削除**
   - `/api/shifts`, `/api/shifts/*`, `/api/contact`、`createShiftHandler`、旧 `/?role=` HTMLRewriter 分岐、旧 `public/og-*.png` 5 枚と `public/_headers` の該当エントリを削除（`ops-alerts` が利用する `CONTACT_EMAIL` バインディングは維持）。
   - `src/worker/index.ts` は 3,444 行 → 約 2,330 行へ縮小。
   - 共有ロジック（`src/shared/*.ts`）の完全削除は今回のスコープ外とし、後続で段階整理可能とする。

## テスト戦略

- ドメイン純粋関数: `src/shared/tatchan-bot.test.ts`（引用シェア整形）、`src/shared/telemetry.test.ts`（4 イベント検証・本文除去）。
- Worker / RAG: `src/worker/hybrid-rag-provider.test.ts`（0002–0018 同期確認）、`src/worker/tatchan-bot.test.ts`（`〜を教えて` 非混入回帰）、`src/worker/index.test.ts`（旧ルート 404・セキュリティ・レート制限・Stripe・AI クォータ返金・ゼロ PII ログ）、`src/worker/edge-features.test.ts`（CSP 維持・旧 OGP 非書換）。
- ゴールデン Eval: `pnpm eval`（Bot 12 件 + 既存 28 件）。
- E2E: `pnpm test:e2e`（Playwright）。

## トレードオフ・リスク

- 外部クライアントが旧 `/api/shifts/*` や `/api/contact` を呼んでいた場合は 404 になる（現行 `tatchan.app` UI からは未使用で、ユーザー合意済み）。
- `node:sqlite` は Node 24 で ExperimentalWarning を出すが、開発・CI の Eval 専用であり本番 Worker ランタイムには一切含まれない。
- ロールバック: コミット単位の revert（`0018` マイグレーションは追加型のため残しても無害）。
