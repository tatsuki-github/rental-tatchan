# ADR-001: 技術スタックと単一デプロイ構成の選定

- **ステータス**: Accepted
- **日付**: 2026-12-28

## コンテキスト

個人開発サービス「レンタルたっちゃん」は、小規模な検証からスタートし、将来的に AI/LLM ストリーミング応答、買い切りチケット・クレジット決済（Stripe Webhook）、および利用履歴の永続化（D1 / KV 等）へ段階的に拡張する予定である。初期段階では固定インフラ費を極力ゼロに抑えつつ、フロントエンドと API を型安全かつ軽量に運用できる基盤が求められる。

## 決定

**Vite + React 19 + TypeScript (`strict`) + Tailwind CSS v4 + Hono（Cloudflare Workers / `@cloudflare/vite-plugin`）** の単一リポジトリ・単一デプロイ構成を採用する。

- 静的アセットは Workers Assets（`not_found_handling: "single-page-application"`）で配信し、`/api/*` のみ `run_worker_first` で Hono Worker にルーティングする。
- ドメイン型・純粋関数は `src/shared/` に集約し、`src/client/` と `src/worker/` の双方向依存を防ぐ（依存方向: `client / worker -> shared`）。
- Lint / Format は Biome に統一し、スタイルは Tailwind CSS v4 を単一情報源とする。

## 検討した代替案と不採用理由

1. **Next.js (App Router) + Vercel**
   - 商用化（買い切り・チケット課金）開始時点で Vercel Pro（月額固定費）が必要になり、初期検証フェーズの固定費ゼロ方針と相反するため不採用。
2. **Next.js (App Router) + Cloudflare Workers (OpenNext)**
   - バンドルサイズ制約や OpenNext アダプタ固有の調整コストが高く、SPA + 軽量 API が主体の本アプリに対して過剰構成となるため不採用。

## 結果・トレードオフ

- **メリット**: ローカル開発・ビルド・デプロイが高速で、Cloudflare Workers 無料枠内で運用を開始できる。Hono RPC による将来の型安全 API 拡張も容易。
- **トレードオフ**: 大量の静的 SEO 記事ページ量産には不向き。記事発信は外部（note / Qiita）で行い、本アプリはプロダクト体験に集中する方針で補完する。
