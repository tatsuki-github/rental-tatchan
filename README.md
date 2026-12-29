# レンタルたっちゃん (`rental-tatchan`)

必要なときだけ「たっちゃん」を雇えるアプリ。陸上指導・教育・仕組み化・人生相談の経験と判断基準を、役割ごとのシフトとして借りられるパーソナルAIサービスです。

## 現在の稼働シフト（全4枠稼働中）

すべてのシフトが選択式ガイドチャット UI と **Gemini REST API + 内蔵ルールベースエンジン** のハイブリッド構成で動作します（`GEMINI_API_KEY` 未設定時や障害時はルールベースへ自動フォールバック）。各シフトは `/?role=<shiftId>` のディープリンク起動と PWA マニフェスト（ホーム画面追加・ショートカット起動、Service Worker なし）に対応しています。各納品カードには **判断基準（根拠チップ：AI 時は「今回効かせたたっちゃんの判断基準」、ルールベース時は「このシフトの基準にした判断軸」）** を表示し、「たっちゃんのトリセツ」モーダルから公開中の判断基準・守る境界・データの扱いをいつでも確認できます。また「印刷 / PDF」ボタンによる単独印刷（折りたたみ解説の自動展開付き）、陸上コーチの **`.ics` カレンダー取り込みファイル** 出力、ヘッダの「履歴」ドロワーからの **初期値オフ（opt-in）** 端末ローカル履歴保存（`running-coach` / `automation-engineer` のみ・外部送信なし）に対応しています。レート制限は `/api/shifts/*` の 4 エンドポイントで共有しており、本番は Cloudflare Workers Rate Limiting binding（`10回/60秒`、`/api/events` は `60回/60秒`）、ローカル/未設定時は isolate 内スライディングウィンドウ（`10回/10分` / `60回/10分`）へフォールバックします。

- **陸上コーチのたっちゃん** (`POST /api/shifts/running-coach`)
  - ランナー区分・目標・走力・週の練習回数・疲労度・ひとこと相談を選択式チップ中心で回答すると、「追い込みすぎず、長く伸ばす」方針の7日間メニューと一言アドバイスを納品書カード形式で返します（走力・ひとこと相談は自由入力も可能）。
  - 納品後は「メニューをコピー」「もう少し軽めにする」「条件を変えてやり直す」「別のたっちゃんを選ぶ」で微調整できます。
- **家庭教師のたっちゃん** (`POST /api/shifts/whyly-tutor`)
  - 学年区分（小学生〜高校生）・5教科・単元・つまずき方・解説スタイル・補足を選ぶと、答えをすぐ教えず原理から導く「つまずきの正体・3ステップ解説・折りたたみ式の確認ミニ問題・次の1問」を返します（単元・補足は自由入力も可能）。
  - 納品後は「解説をコピー」「もっとやさしく言い換える」「別の単元で質問する」「別のたっちゃんを選ぶ」で調整できます。
- **仕組み化担当のたっちゃん** (`POST /api/shifts/automation-engineer`)
  - 課題ジャンル・チーム規模・今のやり方・困りごと・技術スタイル・予算方針・補足を選ぶと、「最小構成スタック・3ステップ導入ロードマップ・注意点・今日15分の最初の一歩」を返します（困りごと・補足は自由入力も可能）。
  - 納品後は「設計メモをコピー」「もっとシンプルにする」「別の課題で相談する」「別のたっちゃんを選ぶ」で調整できます。
- **人生相談のたっちゃん** (`POST /api/shifts/life-counselor`)
  - 相談テーマ（6ジャンル）・気持ちの重さ・ひっかかっていること・今日のゴール・返し方のトーン・補足を選ぶと、「受け止め・大事にしたい軸・選択肢比較・小さな一歩・手放していい思い込み」の整理ノートを返します（相談内容・補足は自由入力も可能）。
  - 納品後は「整理メモをコピー」「もっと優しく受け止める」「もっと小さな一歩にする」「別のテーマで相談する」「別のたっちゃんを選ぶ」で調整できます。強い消耗時は休養と専門窓口をコード側で必ず案内します。

## 技術スタック

- **Frontend**: Vite + React 19 + TypeScript (`strict`) + Tailwind CSS v4
- **API / Edge**: Hono + Cloudflare Workers (`@cloudflare/vite-plugin` による単一デプロイ)
- **Test**: Vitest + Testing Library (`jsdom`) + Playwright (Chromium E2E)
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

## ログドリブン改善運用

追加インフラなし（Cloudflare Workers Logs + ローカル集計 CLI）で、満足度・AI フォールバック率・レイテンシ・ステップ別の詰まりを継続的に確認できます。自由記述本文や生 IP アドレスは記録せず、許可リスト済みのイベントと匿名 UUID v4 のみ扱います。

```bash
# Workers Logs を一時ファイル（リポジトリ外）へ取得してレポート生成（集計後に削除）
pnpm exec wrangler tail --format json > /tmp/rental-tatchan-logs.jsonl
pnpm telemetry:report /tmp/rental-tatchan-logs.jsonl
rm /tmp/rental-tatchan-logs.jsonl
```

クエリ例やシグナル別の改善手順は [docs/guides/log-driven-improvement.md](docs/guides/log-driven-improvement.md) を参照してください。

### その他のスクリプト

| コマンド | 内容 |
| :--- | :--- |
| `pnpm test` | Vitest による単体・統合テスト実行 |
| `pnpm test:watch` | ウォッチモードでテスト実行 |
| `pnpm test:e2e` | Playwright E2E テスト実行（事前に `pnpm build` が必要） |
| `pnpm eval` | ゴールデン Eval スイート実行（`GEMINI_API_KEY=... pnpm eval --live` で実 Gemini スモーク対応） |
| `pnpm lint` | Biome による Lint / Format チェック |
| `pnpm lint:fix` | Biome による自動修正 |
| `pnpm typecheck` | App / Worker / Node 各 `tsconfig` の型チェック |
| `pnpm build` | 型チェック + Vite / Worker 本番ビルド |
| `pnpm cf-typegen` | `wrangler.jsonc` から Workers バインディング型を生成 |
| `pnpm telemetry:report` | Workers Logs（JSON / JSONL）から改善レポートを出力 |
| `pnpm db:migrate:local` | ローカル D1（`rental-tatchan-db`）へマイグレーション適用 |
| `pnpm db:migrate:remote` | 本番 D1（`rental-tatchan-db`）へマイグレーション適用 |
| `pnpm deploy` | ビルドして Cloudflare Workers へ手動デプロイ |

### 課金（Stripe）＋「本人に直接依頼する」（Cloudflare Email Service）の有効化手順

コードとマイグレーションは導入済みで、未設定環境では自動的に「準備中（503 / 無料ルールベース縮退）」で安全動作します。本番有効化は以下の順で行います。

1. **Cloudflare D1 作成と `wrangler.jsonc` 追記**
   - `pnpm exec wrangler d1 create rental-tatchan-db` で取得した `database_id` を `wrangler.jsonc` の `d1_databases`（`binding: "DB"`, `migrations_dir: "migrations"`）へ追加し、`pnpm cf-typegen` と `pnpm db:migrate:remote` を実行。
2. **Cloudflare Email Sending / Routing 設定**
   - Cloudflare Dashboard（または `wrangler email sending enable tatchan.app`）で `tatchan.app` の送信設定と専用受信アドレス検証を完了し、`wrangler.jsonc` に `"send_email": [{ "name": "CONTACT_EMAIL" }]` を追加、`CONTACT_FROM_ADDRESS` を更新、受信先は Wrangler Secret（`pnpm exec wrangler secret put CONTACT_TO_ADDRESS`）へ登録（公開リポジトリに個人メールを残さず、Workers Free の検証済み宛先制限下で ¥0 運用）。
3. **別 Stripe アカウント（`レンタルたっちゃん`）と Secrets 登録**
   - `whyly` / `runners-kit` と別アカウントを作成し、月額商品・Price ID、Customer Portal、Webhook（`https://rental.tatchan.app/api/stripe/webhook`、5 イベント: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`）を登録。
   - `pnpm exec wrangler secret put SESSION_SECRET`（24 文字以上の乱数）、`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID` を登録。
   - テスト決済・Webhook 同期・解約・引き継ぎコード復元を確認後、`wrangler.jsonc` の `BILLING_CHECKOUT_ENABLED` を `"true"` に変更してデプロイ。緊急停止したい場合は `"false"` に戻して再デプロイ。

## ディレクトリ構成

```text
rental-tatchan/
├── .github/workflows/   # PR CI (ci.yml) / 本番自動デプロイ (deploy.yml)
├── docs/
│   ├── adr/             # Architecture Decision Records
│   └── guides/          # 運用・改善ガイド
├── e2e/                 # Playwright E2E テスト
├── public/              # 静的配信アセット（_headers, tatchan-avatar.png, favicon.{svg,png,ico}, og-image.png, manifest.webmanifest, icon-*.png, apple-touch-icon.png）
├── scripts/             # ローカル CLI（telemetry-report.mjs, run-evals.mjs）
├── src/
│   ├── shared/          # Client / Worker 共有のドメイン型・定数・純粋関数
│   ├── worker/          # Hono API (Cloudflare Workers)
│   └── client/          # React SPA
├── .env.example
├── .node-version
├── playwright.config.ts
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
- [ADR-006: 「家庭教師」「仕組み化担当」シフト稼働化と共通ハイブリッド基盤](docs/adr/006-multi-shift-tutor-and-automation.md)
- [ADR-007: 4枠目「人生相談のたっちゃん」追加と決定論的セーフティ設計](docs/adr/007-life-counselor-shift.md)
- [ADR-008: たっちゃん本人の話し方・一次体験ペルソナの一元化](docs/adr/008-tatchan-persona-alignment.md)
- [ADR-009: ログドリブン改善基盤（PII ゼロ構造化ログ + 1 タップフィードバック）](docs/adr/009-log-driven-improvement.md)
- [ADR-010: UI/UX 磨き込み（Light Slate ベース・4シフトテーマ統一・ウェルカムカード化）](docs/adr/010-ui-ux-polish-and-shift-themes.md)
- [ADR-011: 拡張可能なメモリ基盤（Ports & Adapters + 型レベル ACL + Phase 1 Owner Memory）](docs/adr/011-extensible-memory-architecture.md)
- [ADR-012: E2E 回帰ガード・セキュリティヘッダ・OGP・LLM Eval・分散レート制限](docs/adr/012-hardening-e2e-headers-evals-ratelimit.md)
- [ADR-013: 大量アクセス耐性（多層エッジキャッシュ・Singleflight・サーキットブレーカー・AI 予算シェディング）](docs/adr/013-high-traffic-resilience.md)
- [ADR-014: 印刷/PDF 最適化と opt-in 端末ローカル相談履歴](docs/adr/014-print-pdf-and-opt-in-history.md)
- [ADR-015: シフト別ディープリンク・PWA マニフェスト・`.ics` カレンダー出力](docs/adr/015-deep-links-pwa-and-ics-export.md)
- [ADR-016: たっちゃん本人のイラストキャラクター化とアバター・アイコン統一](docs/adr/016-tatchan-character-avatar-and-icons.md)
- [ADR-017: 適用した判断基準の可視化（根拠チップ）と「たっちゃんのトリセツ」](docs/adr/017-applied-principles-and-tatchan-guide.md)
- [ADR-018: Stripe 課金基盤（whyly 準拠）と「本人に直接依頼する」メール送信](docs/adr/018-billing-and-direct-request.md)
- [ADR-019: 課金・直接依頼・共有ファネル計測と公開安全シェア導線](docs/adr/019-funnel-telemetry-and-share.md)
- [ADR-020: シフト別動的 OGP・ゼロ PII 運用通知・Cron 掃除・Phase 2 Hybrid RAG（FTS5）＋ Live Eval・依頼メニュー/横断導線](docs/adr/020-dynamic-ogp-ops-alerts-hybrid-rag.md)

## 運用・拡張ガイド

- [ログドリブン改善ガイド](docs/guides/log-driven-improvement.md)
- [Owner メモリ運用 & 拡張ガイド](docs/guides/owner-memory.md)
