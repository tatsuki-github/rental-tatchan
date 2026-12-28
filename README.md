# レンタルたっちゃん (`rental-tatchan`)

必要なときだけ「たっちゃん」を雇えるアプリ。陸上指導・教育・仕組み化の経験と判断基準を、役割ごとのシフトとして借りられるパーソナルAIサービスです。

## 技術スタック

- **Frontend**: Vite + React 19 + TypeScript (`strict`) + Tailwind CSS v4
- **API / Edge**: Hono + Cloudflare Workers (`@cloudflare/vite-plugin` による単一デプロイ)
- **Test**: Vitest + Testing Library (`jsdom`)
- **Lint / Format**: Biome

## セットアップ & 開発コマンド

Node.js `>= 22.19.0` と `pnpm` を前提としています。

```bash
# 依存パッケージのインストール
pnpm install

# ローカル開発サーバー起動（フロント + Hono Worker API）
pnpm dev

# 品質検証（Lint + テスト + 型チェック + ビルド）
pnpm verify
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
| `pnpm deploy` | ビルドして Cloudflare Workers へデプロイ |

## ディレクトリ構成

```text
rental-tatchan/
├── docs/adr/            # Architecture Decision Records
├── src/
│   ├── shared/          # Client / Worker 共有のドメイン型・定数・純粋関数
│   ├── worker/          # Hono API (Cloudflare Workers)
│   └── client/          # React SPA
├── vite.config.ts
├── vitest.config.ts
├── wrangler.jsonc
└── biome.json
```

## アーキテクチャ決定記録（ADR）

- [ADR-001: 技術スタックと単一デプロイ構成の選定](docs/adr/001-tech-stack-and-architecture.md)
- [ADR-002: テスト戦略と品質ゲート](docs/adr/002-testing-strategy.md)
