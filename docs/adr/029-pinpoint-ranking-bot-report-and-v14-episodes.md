# ADR-029: ピンポイント検索ランキング改善・Bot 集計レポート・実体験エピソード6件（0019）追加

- ステータス: 承認済み（実装完了）
- 日付: 2027-01-02
- 関連 ADR: ADR-019, ADR-028

## 背景

`59e4484` 本番検証の結果、以下の 3 点に改善余地が見つかった。

1. 「普段の生活で昼寝をうまく取り入れるならどのタイミングがいい？」で、`chk-lc-038`（昼寝は午後2時までに15〜20分以内）は取得できていたものの、概念タグヒントの重ね掛けによって `昼寝` を含まない汎用 `mem-lc-*` に負けて上位 3 件から外れていた（`mode: "rule_based"` では 1 件目がそのまま見出しになるため体感精度に直結）。
2. `pnpm telemetry:report`（`src/shared/telemetry-report.ts`）が `bot_*` イベントの集計セクションと改善提案を持っていなかった（またフラットなサーバーログ形式の `confidence` / `category` / `source` / `hasExcerpt` / `quotaExceeded` の正規化が抜けていた）。
3. `index.html` の `apple-mobile-web-app-title` が `"たっちゃん"` のままだった。また実体験エピソードは 14 件にとどまっていた（`stripe_direct_ticket_paid` の運用メール通知は `ops-alerts.ts` / `billing-service.ts` に実装済みであることを再確認）。

## 決定

1. **ピンポイント一致優先のランキング改善＋2段階概念フォールバック（`src/worker/tatchan-bot-retrieval.ts`）**
   - `scoreOwnerMemory` で、クエリ語・フレーズが 1 件も一致していない汎用メモリには通常パスで `hintTags` 加点を付与しない（`isOverview` のみ例外）、かつ `hintTags` 加点は上限 1 回分（`+2.5`）に抑える。
   - ただし、一次パス（メモリ＋FTS5チャンク）の両方が 0 件で `hintTags` がある場合のみ、概念ヒントのみのドメイン一致メモリをフォールバック採用する（「数学のコツは？」や D1 障害時の「ランニングの考え方は？」の 0 件退行を防止）。
   - `scoreKnowledgeChunk` の `sourceLabel` 2-gram 一致加点を `+3` → `+6` へ引き上げ、質問の核心語にタイトルが一致する具体チャンク（例: `chk-lc-038`）を最上位に浮上させる。
   - `BotEvalCase` に `expectTopSourceIds`（上位 3 件必須）を追加し、17 ケースで回帰を固定。
2. **`telemetry-report.ts` に `たっちゃんBot サマリー` とフラットログ正規化を追加**
   - `BotMetrics`（回答件数・AI/抜粋・上限到達率・根拠確度内訳・公開情報なし率・スターター別クリック・引用シェア・直接質問 CTA 遷移）を集計・Markdown 出力。
   - `noInfoRate >= 25%`（4件以上）および `quotaRate >= 20%`（5件以上）で改善アクションを自動提示。
3. **本人確認済み実体験エピソード 6 件追加（合計 250 件）＋ `index.html` 統一**
   - `chk-rc-066`, `chk-rc-067`, `chk-ae-051`, `chk-ae-052`, `chk-wt-044`, `chk-core-045` を `knowledge-corpus.ts` と forward-only `migrations/0019_knowledge_chunks_v14_episodes.sql` に追加。
   - `index.html` の `apple-mobile-web-app-title` を `"たっちゃんBot"` に統一。
4. **旧4シフトの内部 AI モジュール（`src/worker/*-ai.ts` 等）の扱い**
   - `eval-runner.ts` の 28 件の安全回帰 Eval が参照しているため、今回は機能維持を優先して温存し、将来的に Eval ごと整理する方針とする。

## ロールバック方針

- コミット単位の `git revert` で復旧可能（`0019` は追加型マイグレーションのため残しても無害）。
