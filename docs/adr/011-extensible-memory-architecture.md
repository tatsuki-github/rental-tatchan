# ADR-011: 拡張可能なメモリ基盤（Ports & Adapters + 型レベル ACL + Phase 1 Owner Memory）

### Status
Accepted（2026-12-29）

### Context
`rental-tatchan` はこれまで、たっちゃん本人の価値観や一次体験を `src/shared/tatchan-persona.ts` の文字列配列に保持し、そのまま各シフトのプロンプトへ直接連結していた。今後、以下の段階的進化を見込んでいる。

1. **Phase 1（現在）**: たっちゃん本人（owner）の経験・判断基準を構造化メモリとして注入する。
2. **Phase 2（将来）**: 大量の記事・メモ・練習ログ等を対象とした **Hybrid RAG**（BM25/FTS5 + ベクトル検索 + Rerank + 引用ID強制）を接続する。
3. **Phase 3（将来）**: 必要時に複数回の検索ツール呼び出しを行う **Agentic RAG**（上限ステップ・読取専用ツール・ループ検知）へ拡張する。
4. **Phase 4（将来 / AuthN 導入後）**: 希望する相談者に対する **ユーザー側メモリ**（opt-in 同意・削除権・統合履歴）へ対応する。

そのまま文字列追記を続けると、ID による根拠追跡・文字数バジェット制御・信頼境界分離・ユーザー間分離（IDOR 防止）が破綻する。一方で、認証未整備・データ量未成熟な現段階で D1 や Vectorize、Agent ループを先行構築するのは YAGNI 違反であり、運用・課金・セキュリティリスクを増大させる。

### Decision
We will adopt **Modular Monolith（Quantum = 1）上の Ports & Adapters 構成**で Phase 1 の **Static Owner Memory** のみを実装し、将来の RAG / Agentic RAG / User Memory への拡張境界を型契約と CI フィットネス関数で先に固定する。

1. **単一ポート `KnowledgeContextProvider`（`src/shared/knowledge-context.ts`）**
   - `retrieve(query: KnowledgeQuery): Promise<KnowledgeContextBundle>` を唯一の取得契約とし、`createCompositeKnowledgeProvider` による複数ソース並列合成（重複排除・バジェット再適用・部分障害時のグレースフルデグラデーション）を提供する。
   - Phase 2 の `HybridRagProvider`、Phase 3 の `AgenticRetrievalOrchestrator`、Phase 4 の `UserMemoryProvider` はいずれも同インターフェース実装として `createShiftHandler` や各 `*-ai.ts` をほぼ無変更で差し込める。
2. **型レベル ACL・fail-closed 分離（Pre-retrieval Enforcement）**
   - `MemoryScope` を判別共用体で定義し、`namespace: "user"` は `authenticatedUserId` を必須化する。
   - `validateMemoryEntry` で `user` メモリの `visibility: "public"` 指定や `ownerUserId` 欠落を拒否する。
   - `isMemoryAccessibleForScope` を検索前フィルタとして適用し、`status !== "active"`・`supersededBy`・期限切れ `ttlExpiresAt`・`private_owner`・他ユーザー記憶・未認証（`null`）を fail-closed で遮断する。
   - `SHIFT_USER_MEMORY_POLICY` により、未成年利用を含む `whyly-tutor` と繊細な相談を扱う `life-counselor` は将来の自動記憶抽出をデフォルト無効（`disabled`）で固定する。
3. **信頼境界の統一と XML デリミタ防御（全4シフト共通）**
   - `src/shared/tatchan-persona.ts` は「話し方・禁止トーン（Trusted Voice）」のみを保持し、経験・価値観の正本（SSOT）を `src/shared/owner-memory.ts` へ集約する（既存参照は純粋導出で互換維持）。
   - 全4シフトの `*-ai.ts` が信頼済み指示（`buildTrustedVoiceBlock` + `ルール:`）を **Gemini REST API の `system_instruction` チャネル** へ分離し、非信頼データ（`<owner_memory>` / `<retrieved_knowledge>` / `<user_memory>` / `<user_input>`）を `contents[0]` 側で隔離する。
   - `escapeContextDelimiters` が不可視/制御/bidi 文字を除去し、`&`・`<`・`>`・`＜`・`＞` を一括エスケープして境界タグ脱出・全角偽装・未閉じタグを遮断する。単一行フィールド・ID・キーは `sanitizeSingleLineContextText` で改行偽装も防止する。
   - `life-counselor` の高負荷時ルールおよび `enforceSafetyNotice` 後処理はコンテキスト外で最優先維持する。
4. **決定論的ランキング・文字数バジェット・PII ゼロ検索観測性**
   - `createStaticOwnerMemoryProvider` は `priority` → タグ一致数（重複タグ無効）→ `updatedAt` → `id` の決定論的順序でソートし、**エスケープ後の整形行長**で `maxOwnerMemoryChars`（初期 `1200` 文字）を適用する（greedy skip-and-continue: 上位が上限超過した場合はスキップして収まる後続を採用し `droppedForBudgetCount` を加算）。
   - `createCompositeKnowledgeProvider` は **子プロバイダ出力を信用せず** マージ後に再検証・ACL/ポリシー再適用し、**ソート後に ID 重複排除**・子プロバイダ別タイムアウト・異常値サニタイズを行う。
   - `ttlExpiresAt` は **UTC `00:00`** 基準で期限判定し、不正日付・不正 `nowIsoDate` は fail-closed（`false`）とする。
   - `shift_generation_completed` ログへ `contextVersion`・`contextApplied`・`retrievalStrategy`・`retrievalLatencyMs`・`memoryIds` / `chunkIds`（ID 許可リスト検証済み）・`droppedForBudgetCount` を追加し、生クエリや本文は一切記録しない（ADR-009 準拠）。
   - `apiKey` 未設定（`rule_based`）時は LLM 注入を行わないため、メモリ検索ログは出力しない。`provider.retrieve` 例外時は HTTP 500 にせず `knowledge_provider_degraded` を記録して継続する。

### Consequences
- **ポジティブ**:
  - 追加クラウドコスト・レイテンシ増加ゼロ（`< 1ms`）で、本番水準の境界設計・観測性・セキュリティガードを確立できた。
  - 将来 RAG やユーザーメモリを足す際、既存プロンプトビルダーや HTTP 契約を壊さずにアダプタ追加だけで移行できる。
  - CI で実行されるフィットネス関数により、シードの公開安全性・ACL 隔離・タグ脱出防止・バジェット挙動が継続保証される。
- **ネガティブ / トレードオフ**:
  - 現時点では owner メモリの更新に PR / デプロイが必要（ただし Git 履歴による完全監査とレビューゲートを優先した意図的選択）。
  - `queryTerms` は構造化列挙値ベースのタグ一致にとどまるため、自由記述の微細な意味検索は Phase 2（Hybrid RAG）導入まで対象外。

### Compliance
以下のフィットネス関数テスト（`pnpm verify` / CI 必須）で継続検証する。

- `src/shared/knowledge-context.test.ts`: `OWNER_MEMORY_SEED` 全件（`id` / `content` / `tags`）の型検証・ID 一意性・`visibility === "public"`・PII/秘密鍵/境界タグ禁止・4 シフトの 0 ドロップ余裕確認・`SHIFT_USER_MEMORY_POLICY`・TTL/不正日付/status/`supersededBy`/roleScopes/クロスユーザー遮断・`escapeContextDelimiters` / `sanitizeSingleLineContextText`。
- `src/worker/knowledge-provider.test.ts`: 決定論的ランキング・整形後行長バジェット・`user` スコープ fail-closed・`createCompositeKnowledgeProvider` の再検証 ACL/ポリシー強制・ソート先行重複排除・`NaN` 保護・タイムアウト/部分障害劣化・プロンプト境界隔離。
- `src/worker/*-ai.test.ts`（全4シフト）: `system_instruction` 分離と `<user_input>` タグ脱出エスケープ。
- `src/worker/index.test.ts`: LLM 経路での `<owner_memory>` / `<user_input>` 注入・`contextApplied`/`chunkIds` 付き非 PII ログ・`provider.retrieve` 例外時のグレースフル劣化。
- `src/shared/telemetry-report.test.ts`: 検索診断 4 項目の許可リスト解析。

### Alternatives
- **代替案 A（`tatchan-persona.ts` への文字列追記継続）**: 実装最小だが、引用 ID・バジェット上限・ACL・RAG 差し替え・ユーザー分離に対応できず、技術的負債が急増するため不採用。
- **代替案 B（Phase 1 から D1 + Vectorize + Agent RAG を構築）**: 拡張機能は先に揃うが、認証基盤不在下でのユーザーメモリ保持リスク、データ量に対する過剰設計、運用/課金コスト増から不採用。
- **代替案 C（外部 JSON / Markdown をビルド時ロード）**: RAG チャンク化との親和性は高いが、型安全性と Vite/Worker アセット設定の複雑さが増すため、まずは TS モジュール＋型契約で始め、文書数が増えた段階で Phase 2 と合わせて移行する。

### Notes
- 関連 ADR: [ADR-008: たっちゃん本人の話し方・一次体験ペルソナの一元化](008-tatchan-persona-alignment.md), [ADR-009: ログドリブン改善基盤](009-log-driven-improvement.md)
- 運用ガイド: [docs/guides/owner-memory.md](../guides/owner-memory.md)
- 将来の `UserMemoryRepository` 契約（全変更系に `authenticatedUserId` 必須）のみ `src/shared/knowledge-context.ts` に予約し、AuthN / 同意 UI / 削除権 UI が整うまで実装しない。
