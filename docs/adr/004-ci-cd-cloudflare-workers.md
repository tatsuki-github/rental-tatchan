# ADR-004: GitHub Actions による Cloudflare Workers 自動デプロイと CI 品質ゲート

- **ステータス**: Accepted
- **日付**: 2026-12-28

## コンテキスト

`main` ブランチへの `push` をトリガーに Cloudflare Workers へ自動デプロイしつつ、壊れたコードが本番へ流出しない最小限かつ安全なデリバリーパイプラインが必要となった。

## 決定

1. **PR CI と本番デプロイの分離**
   - `.github/workflows/ci.yml`: `pull_request`（`main` 向け）で `lint`・`typecheck`・`test`・`build` の 4 ジョブを並列実行し、`concurrency`（`cancel-in-progress: true`）で古い実行を自動キャンセルしてフィードバックを高速化する。
   - `.github/workflows/deploy.yml`: `main` への `push`（および手動再実行用 `workflow_dispatch`）で `pnpm verify`（lint + test + typecheck + build）を通過した同一ビルド成果物を `pnpm exec wrangler deploy` でそのままデプロイする。
   - 本番デプロイの `concurrency` は `cancel-in-progress: false` とし、途中のデプロイ中断を防ぐ。
2. **最小権限・再現性・サプライチェーン配慮**
   - 両ワークフローとも `permissions: { contents: read }` に最小化する。
   - `.node-version`（`22.19.0`）と `package.json` の `packageManager`（`pnpm@12.26.0`）を単一情報源とし、`pnpm install --frozen-lockfile` でローカルと CI の環境差異を排除する。
   - サードパーティのデプロイ専用 Action を増やさず、`pnpm-lock.yaml` にピン留め済みの `wrangler` を `pnpm exec wrangler deploy` で直接実行する。
3. **カスタムドメイン運用・スモーク検証・切り戻し**
   - `tatchan.app` 取得済みのため、`wrangler.jsonc` の `routes` に `rental.tatchan.app`（`custom_domain: true`）を設定し、CI デプロイ時もカスタムドメインの紐づけを維持する（`workers_dev: true` も併用）。
   - GitHub Repository Variables に `APP_BASE_URL`（`https://rental.tatchan.app`）を設定し、デプロイ直後に `GET /api/health` のスモークチェックを自動実行する。
   - 問題発生時は `pnpm exec wrangler rollback` で 1 コマンド切り戻し可能とする。

## 今後の強化候補

- GitHub Actions の各 `uses:` をコミット SHA ピン留め＋Dependabot 更新に移行する。
- Cloudflare Workers の Secret（`GEMINI_API_KEY`）は `wrangler secret put` または Cloudflare ダッシュボードで管理し、GitHub Actions 経由の露出を最小限に保つ。
