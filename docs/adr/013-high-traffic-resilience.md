# ADR-013: 大量アクセス耐性（多層エッジキャッシュ・Singleflight・サーキットブレーカー・AI 予算シェディング）

### Status
Accepted（2026-12-29）

### Context
`rental-tatchan` は全 4 シフト稼働・セキュリティ強化（`af9c93f`）まで完了したが、SNS 拡散や大規模ポートフォリオ閲覧などのスパイク時に以下の 4 つのボトルネック・課金リスクがあった。

1. **静的アセット・読取専用 API のキャッシュヘッダ未設定**: `public/_headers` に `Cache-Control` がなく、`/api/shifts` も `no-store` のままだった。
2. **Gemini API のグローバル総量上限・サーキットブレーカー不在**: IP 単位レート制限（`10 / 60s`）は 1 万人規模の分散アクセスを止められず、さらに `429` リトライが過負荷を 2 倍に増幅していた。
3. **同一プリセット要求の重複呼び出し**: 選択式 UI のためプリセット＋補足なしリクエストが大半を占めるが、キャッシュも Singleflight もなく全件が Gemini へ直行していた。
4. **テレメトリ洪水によるログ課金リスク**: `/api/events` に PoP 全体の総量上限がなかった。

### Decision
単一 Durable Object によるグローバル直列化（ホットスポット・レイテンシ増大）は避け、**Cloudflare エッジの強みを活かした 4 層防御 + グレースフル劣化**を採用する。

1. **Layer 1: CDN 静的キャッシュ & 公開 API キャッシュ（`public/_headers`, `src/worker/index.ts`）**
   - `/assets/*`（Vite ハッシュ付き）に `public, max-age=31536000, immutable`、`/og-image.png` / `/favicon.svg` に `public, max-age=86400, stale-while-revalidate=604800`、`/` と `/index.html` に `no-cache` を設定。
   - 静的公開 JSON の `GET /api/shifts` にはブラウザ・下流プロキシ向けに `public, max-age=300, stale-while-revalidate=600` を返し、他 API は引き続き `no-store` を維持する（注: `run_worker_first: ["/api/*"]` かつ `cache.enabled` 未設定の構成では Cloudflare エッジは Worker をバイパスしない。さらなるエッジ吸収が必要になった場合は `caches.default` または Workers Caching を検討する）。
2. **Layer 2: プリセット限定 2 層キャッシュ + Singleflight（`src/worker/ai-resilience.ts`, `src/worker/index.ts`）**
   - プライバシー保護のため、**`note === ""` かつ各シフトの定義済みプリセット完全一致**（`life-counselor` はさらに `!isHighDistressContext`）のリクエストのみ、L1 isolate LRU（上限 128 件）・L2 Edge Cache（`caches.default`）・In-Flight Singleflight（上限 256 キー）の対象とする。自由記述・高負荷相談は必ずバイパスする。
   - キャッシュキーは `roleId` / `OWNER_MEMORY_CONTEXT_VERSION` / 検証済み `model` / 固定キー順の正規化入力に対する `SHA-256` ハッシュとし、読取時は各シフトの型ガードでゼロトラスト再検証する。
   - TTL は 3 シフト `3600s`、非高負荷プリセットの `life-counselor` `1800s`（L2→L1 昇格時は上限 `300s`）。`rule_based` 結果および `provider.retrieve()` 失敗時のメモリ未適用 AI 応答はキャッシュしない。L2 待機後の Double-Checked Locking で L1 再チェックを行う。
3. **Layer 3: PoP 単位グローバル予算シェディング + Adaptive Circuit Breaker + 同時実行上限**
   - `wrangler.jsonc` に `GLOBAL_AI_RATE_LIMITER`（`49203`, `60 / 60s`）と `GLOBAL_EVENT_RATE_LIMITER`（`49204`, `600 / 60s`）を追加し、固定キー `"global"` で評価する。
   - `GLOBAL_AI_RATE_LIMITER` 超過・サーキットブレーカー OPEN（連続障害中の `429` × 2 または一過性障害 × 5、`30s` クールダウン＋`30s` リース付き `half_open` 単一プローブ＋`releaseProbe()` によるリーク防止）・isolate 同時実行上限（`8` 件）のいずれかに当たった場合、**HTTP 429/500 ではなく内蔵 `rule_based` エンジン（`200 OK`, `< 1ms`）へ即座にグレースフル劣化**させる。
   - `gemini-client.ts` では `429` リトライを廃止（過負荷増幅防止）し、`503` のみ最大 1 回リトライとする。
   - `GLOBAL_EVENT_RATE_LIMITER` 超過時は `202 Accepted`（`{ ok: true, dropped: true }`）で静かに破棄し、ログ洪水・UX 悪化を防ぐ。
4. **Layer 4: 非 PII スパイク観測性**
   - `shift_generation_completed` ログへ `cacheStatus`（`hit_memory` / `hit_edge` / `coalesced` / `miss` / `bypass`）と `degradedReason`（`ai_budget_exceeded` / `circuit_open` / `concurrency_limited`）を追加する（本文・IP・キー非記録）。

### Consequences
- **ポジティブ**:
  - スパイク時もページロードは CDN で完結し、API 側もプリセット要求はキャッシュ/Singleflight で吸収、AI 枠超過時は `200 OK` の `rule_based` 応答（`< 1ms`）でサービス全断と Gemini 課金爆発を同時防止できる。
  - 単一リージョンボトルネック（単一 Durable Object）を持たないため、グローバルに水平スケールする。
- **ネガティブ / トレードオフ**:
  - `GLOBAL_AI_RATE_LIMITER` / `GLOBAL_EVENT_RATE_LIMITER` は Cloudflare PoP 別・結果整合のため、世界全体の厳密な日次トークン課金上限は Gemini API 側のクォータ/予算アラート（または将来の Cloudflare AI Gateway）で補完する。
  - L1 キャッシュとサーキットブレーカーは isolate 単位だが、L2 `caches.default` と `GLOBAL_AI_RATE_LIMITER` が PoP 単位で協調する。

### Compliance
- `src/worker/ai-resilience.test.ts`: サーキットブレーカー・同時実行上限・Singleflight・LRU/TTL/破損検証・SHA-256 キー/Edge Cache。
- `src/worker/gemini-client.test.ts`: `429` 非リトライ・`503` 最大 1 回リトライ・`onUpstreamOutcome` 通知。
- `src/worker/index.test.ts`: `GET /api/shifts` キャッシュヘッダ、プリセットキャッシュヒット・自由記述バイパス・高負荷 `life-counselor` バイパス・並行バースト Singleflight 集約・`GLOBAL_AI_RATE_LIMITER` 超過時の `200 OK rule_based` 劣化・`GLOBAL_EVENT_RATE_LIMITER` 超過時の `202 dropped`。
- `pnpm cf-typegen` / `pnpm verify` / `pnpm eval` / `pnpm test:e2e`。

### Alternatives
- **代替案 A（単一 Durable Object でグローバル同時実行/日次上限管理）**: 厳密だが全リクエストに 100〜250ms の直列 RTT とホットスポット障害点を生むため、現行規模では不採用。
- **代替案 B（AI 枠超過時に HTTP 429 を返す）**: スパイク時に一般ユーザーがエラー画面を見て離脱するため、`rule_based` での `200 OK` 継続提供を採用。
- **代替案 C（自由記述も含めてキャッシュ）**: ユーザー間での個人情報推測・漏洩リスクがあるため、プリセット完全一致＋補足空欄＋非高負荷のみに厳格限定。

### Notes
- 将来さらなる大規模化（複数 PoP 横断の厳密日次予算・プロバイダ冗長化）が必要になった際は、**Cloudflare AI Gateway** の導入を第一候補とする。
- 関連 ADR: [ADR-009: ログドリブン改善基盤](009-log-driven-improvement.md), [ADR-011: 拡張可能なメモリ基盤](011-extensible-memory-architecture.md), [ADR-012: E2E・ヘッダ・Eval・分散レート制限](012-hardening-e2e-headers-evals-ratelimit.md)
