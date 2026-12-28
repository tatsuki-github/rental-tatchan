# レンタルたっちゃん (`rental-tatchan`)

必要なときだけ「たっちゃん」を雇えるアプリ。陸上指導・教育・仕組み化の経験と判断基準を、役割ごとのシフトとして借りられるパーソナルAIサービスです。

## 現在の稼働シフト（MVP）

- **陸上コーチのたっちゃん** (`POST /api/shifts/running-coach`)
  - 選択式ガイドチャット UI でシフト選択からランナー区分・目標・走力・週の練習回数・疲労度・ひとこと相談までを基本タップのみで回答すると、「追い込みすぎず、長く伸ばす」方針の7日間メニューと一言アドバイスを納品書カード形式で返します（走力・ひとこと相談は「自分で入力する」から自由入力も可能）。
  - 納品後は「メニューをコピー」「もう少し軽めにする」「条件を変えてやり直す」「別のたっちゃんを選ぶ」の選択チップでそのまま微調整・再相談できます。
  - `GEMINI_API_KEY` が未設定でも、内蔵の「たっちゃん基準エンジン（ルールベース）」でそのまま動作します。

## 技術スタック

- **Frontend**: Vite + React 19 + TypeScript (`strict`) + Tailwind CSS v4
- **API / Edge**: Hono + Cloudflare Workers (`@cloudflare/vite-plugin` による単一デプロイ)
- **Test**: Vitest + Testing Library (`jsdom`)
- **Lint / Format**: Biome
- **CI/CD**: GitHub Actions (`ci.yml` / `deploy.yml`)

## セットアップ & 開発コマンド

Node.js `22.19.0`（`.node-version`）と `pnpm`（`packageManager` 指定）を前提としています。

```bash
# 依存パッケージのインストール
pnpm install

# ローカル開発サーバー起動（フロント + Hono Worker API）
pnpm dev

# 品質検証（Lint + テスト + 型チェック + ビルド）
pnpm verify
```

### AI 生成（Gemini API）を有効にする場合

`.env.example` を参考に `.dev.vars` を作成して `GEMINI_API_KEY` を設定すると、Gemini による構造化メニュー生成に切り替わります（未設定時や障害時はルールベースへ自動フォールバック）。

```bash
cp .env.example .dev.vars
# .dev.vars 内の GEMINI_API_KEY にキーを設定
```

本番（Cloudflare Workers）では `pnpm exec wrangler secret put GEMINI_API_KEY` で設定します。

## 自動デプロイ（GitHub Actions → Cloudflare Workers）

`main` ブランチへ `push` すると、`.github/workflows/deploy.yml` が `pnpm verify`（Lint・テスト・型チェック・ビルド）を通過したうえで Cloudflare Workers へ自動デプロイします。

### 初回のみ必要な GitHub リポジトリ設定

GitHub の **Settings → Secrets and variables → Actions** で以下を登録してください。

1. **Repository secrets（必須）**
   - `CLOUDFLARE_API_TOKEN`: Cloudflare ダッシュボードで「Edit Cloudflare Workers」テンプレートから作成した API トークン
   - `CLOUDFLARE_ACCOUNT_ID`: Cloudflare ダッシュボード右サイドバーに表示される Account ID
2. **Repository variables（任意・推奨）**
   - `APP_BASE_URL`: 本番 URL（現在: `https://rental.tatchan.app`）。設定するとデプロイ直後に `/api/health` のスモークチェックを自動実行します。

### ロールバック手順

デプロイ後に問題が見つかった場合は、ローカルから 1 コマンドで直前のバージョンへ切り戻せます。

```bash
pnpm exec wrangler rollback
```

### その他のスクリプト

| コマンド | 内容 |
| :--- | :--- |
| `pnpm test` | Vitest による単体・統合テスト実行 |
| `pnpm test:watch` | ウォッチモードでテスト実行 |
| `pnpm lint` | Biome による Lint / Format チェック |
| `pnpm lint:fix` | Biome による自動修正 |
| `pnpm typecheck` | App / Worker / Node 各 `tsconfig` の型チェック |
| `pnpm build` | 型チェック + Vite / Worker 本番ビルド |
| `pnpm cf-typegen` | `wrangler.jsonc` から Workers バインディング型を生成 |
| `pnpm deploy` | ビルドして Cloudflare Workers へ手動デプロイ |

## ディレクトリ構成

```text
rental-tatchan/
├── .github/workflows/   # PR CI (ci.yml) / 本番自動デプロイ (deploy.yml)
├── docs/adr/            # Architecture Decision Records
├── src/
│   ├── shared/          # Client / Worker 共有のドメイン型・定数・純粋関数
│   ├── worker/          # Hono API (Cloudflare Workers)
│   └── client/          # React SPA
├── .env.example
├── .node-version
├── vite.config.ts
├── vitest.config.ts
├── wrangler.jsonc
└── biome.json
```

## アーキテクチャ決定記録（ADR）

- [ADR-001: 技術スタックと単一デプロイ構成の選定](docs/adr/001-tech-stack-and-architecture.md)
- [ADR-002: テスト戦略と品質ゲート](docs/adr/002-testing-strategy.md)
- [ADR-003: 1号機「陸上コーチのたっちゃん」MVP の構造化納品とハイブリッド生成設計](docs/adr/003-running-coach-mvp.md)
- [ADR-004: GitHub Actions による Cloudflare Workers 自動デプロイと CI 品質ゲート](docs/adr/004-ci-cd-cloudflare-workers.md)
- [ADR-005: 選択式ガイドチャット UI への移行](docs/adr/005-choice-driven-chat-ui.md)
