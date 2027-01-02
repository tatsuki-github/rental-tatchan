# ADR-027: `tatchan-bot`（`https://tatchan.app`）への全面設計変更

- **Status**: Accepted
- **Date**: 2027-01-02

## Context
これまで `rental-tatchan`（`https://rental.tatchan.app`）として選択式ウィザード型サービスを育ててきたが、よりシンプルで作者本人らしさが伝わる「**たっちゃん本人の公開情報から回答する Bot**」へと大きく舵を切ることになった。

## Decision
1. **サービス・リポジトリ・URL の刷新**
   - リポジトリ名・パッケージ名・表示名を **`tatchan-bot`** へ変更し、公開 URL を **`https://tatchan.app`** に統一する。
   - 旧 URL（`https://rental.tatchan.app`）は Worker 内で `301` リダイレクトする（移行期間中の安全のため `/api/stripe/webhook` のみリダイレクト除外）。
   - Cloudflare Secrets と D1 データベース（`database_id: 6af05f45-c610-4141-852e-1160936eac40`）の損失・再構築リスクを避けるため、Worker 内部名と D1 内部名は維持する。
2. **根拠付き横断 RAG（ゼロ・ハルシネーション設計）**
   - 既存の `owner-memory.ts`（65 件）と D1 FTS5 `knowledge_chunks`（51 件）を役割制限なしで横断検索する `retrieveTatchanBotContext` を導入する。
   - `visibility === "public"` かつ禁止パターン非該当の項目のみ注入し、**根拠が 0 件の質問は Gemini を呼ばずに「公開情報に見当たらないため断言できない」と正直に返す**。
   - `sources` は常にサーバーが実取得レコードから付与し、モデル生成の出典 ID は信頼しない。
3. **1 画面チャット UI ＋直近履歴のみメモリ保持**
   - DB への会話本文保存はゼロ。直近 4 往復（最大 8 メッセージ）のみリクエストで送信し、自然な続き質問に対応する。
4. **Stripe Plus・応援チップの維持**
   - 既存の月額 Plus（¥480）・30 日パス・応援チップ・最小フッター 5 項目を維持し、ドメイン・同意文言を `https://tatchan.app` へ更新する。

## Consequences
- 誰が見ても 1 秒で分かるパーソナル Q&A Bot になり、根拠アコーディオンで信頼性が見える。
- 今後は `src/shared/owner-memory.ts` と `src/shared/knowledge-corpus.ts` を育てるだけで Bot の知識がそのまま賢くなる。
