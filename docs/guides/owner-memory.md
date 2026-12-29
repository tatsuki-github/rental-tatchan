# Owner メモリ運用 & 拡張ガイド

`rental-tatchan` は現在 **Phase 1（Static Owner Memory）** として、たっちゃん本人の公開可能な経験・判断基準を [owner-memory.ts](../../src/shared/owner-memory.ts) で管理しています（設計判断の詳細は [ADR-011](../adr/011-extensible-memory-architecture.md)）。

## 1. 新しいメモリを追記する手順

1. `src/shared/owner-memory.ts` の `OWNER_MEMORY_SEED` へエントリを追加します。
   - `id`: 一意の固定 ID（`mem-<scope>-<num>`、例: `mem-rc-005`）。一度公開した ID は再利用しない。
   - `namespace`: `"owner"`
   - `visibility`: `"public"`（公開 Web アプリへ出してよい内容のみ）
   - `roleScopes`: `"all"` または対象シフト配列（`["running-coach"]` など）
   - `kind`: `"principle"` / `"experience"` / `"fact"` / `"preference"` / `"constraint"` / `"episode"`
   - `priority`: `1`（最優先）〜 `3`（余裕があれば注入）
   - `content`: 220 文字以内。簡潔・事実ベースで記載。
   - `tags`: 検索・優先付け用の小文字タグ（1〜12 件）。
   - `updatedAt`: `YYYY-MM-DD`（`ttlExpiresAt` は UTC `00:00` 基準で失効）
2. 内容を変更・更新する場合は、必要に応じて旧エントリを `status: "archived"` ＋ `supersededBy: "<new-id>"` にすると履歴を保てます（`status: "active"` のまま `supersededBy` を付けることはできません）。
3. 意味のある変更時は `OWNER_MEMORY_CONTEXT_VERSION`（例: `"mem-v2"`）を更新すると、Workers Logs 上で改善の Before / After を切り分けできます。
4. `pnpm verify` および `pnpm eval` を実行し、CI フィットネス関数（形式・重複・公開属性・PII/禁止語・境界タグ）と 20 件のゴールデン Eval ケースを通過させてから PR 反映します。
   - 現行バージョンは `mem-v12` です（`mem-v11` の内容に加え、追い込みすぎの失敗経験と罪悪感なく休む割り切り・ズレた考え方で自分で気づくほどき方の 2 件および、サポートで嬉しい瞬間・日常の息抜きを含む `0008` FTS5 チャンク 4 件を追加。さらに Hybrid RAG 専用として `0009` に悪天候時のペース切替・テスト前日の配点優先・AI で人間が最終確認する 4 境界・SNS 焦りの受け止め方・締めの口癖の 5 チャンクを追加）。

## 2. 公開安全性チェックリスト（厳禁項目）

以下は `OWNER_MEMORY_SEED` に**絶対に含めないでください**（CI でもメール・電話・秘密鍵・境界タグを自動検出します）。

- 氏名・連絡先・所属先・生年月日・住所詳細などの個人特定情報
- 生徒・保護者・関係者などの実名や個人が特定できるエピソード
- メールアドレス・電話番号・API キー・内部 URL
- `<owner_memory>` / `</user_input>` / `<system>` 等の制御タグ

## 3. 将来の拡張手順（Phase 2〜4）

呼び出し元（`src/worker/index.ts` および各 `*-ai.ts`）は `KnowledgeContextProvider` ポートのみに依存しているため、以下の順で安全に拡張できます。

- **Phase 2（Hybrid RAG — D1 FTS5 実装済み + Vectorize 差し替え口）**: `migrations/0002_knowledge_chunks_fts.sql` と `src/worker/hybrid-rag-provider.ts`（日本語 2-gram + BM25 + RRF）を実装済み。自由記述を含むリクエスト時のみ `createCompositeKnowledgeProvider([defaultKnowledgeProvider, createHybridRagKnowledgeProvider({ db })])` で合成し `<retrieved_knowledge>` に注入します。Cloudflare Vectorize を追加する場合は `VectorSearchPort` 実装を渡すだけで拡張できます。
- **Phase 3（Agentic RAG）**: 読取専用の検索ツール群のみを `maxSteps`・タイムアウト・ループ検知付きで回す `AgenticRetrievalOrchestrator` を実装し、同ポートを実装して差し込みます。
- **Phase 4（User Memory — AuthN 導入後）**: `UserMemoryRepository` を実装する前に、認証基盤・明示オプトイン同意 UI・閲覧/編集/全削除（`deleteAllForUser`）UI を整備します。`SHIFT_USER_MEMORY_POLICY` に従い、`whyly-tutor` と `life-counselor` はデフォルト無効を維持してください。
