# tatchan-bot

**https://tatchan.app**

作者「たっちゃん」本人の公開情報（考え方・経験・判断基準）だけから、根拠付きで回答するパーソナル Q&A Bot です。  
公開情報にないこと・分からないことは、推測せず正直に「分からない」と返します。

## 主な特徴
- **横断 RAG（ゼロ・ハルシネーション設計）**: `src/shared/owner-memory.ts`（65件の公開メモリ）＋ Cloudflare D1 FTS5 `knowledge_chunks`（51件のナレッジ）を横断検索し、根拠が 0 件なら AI を呼ばず正直に返答します。
- **根拠の見える化**: すべての回答で、実際に参照したメモリ・チャンクをサーバー側から付与し、「根拠になったたっちゃんの情報」として展開確認できます。
- **プライバシー最小設計**: 会話本文は DB に保存しません（直近 4 往復のみメモリ送信）。個人情報や所属先はナレッジに一切含めません。
- **安全なフォールバック**: Gemini 未設定・障害・日次上限時は、公開情報からの抜粋回答へ自動で切り替わります。
- **Stripe Plus / 応援チップ対応**: `/pricing`（月額 ¥480／買い切り 30 日パス）と `/tip`（単発応援チップ）を `https://tatchan.app` で提供。

## 開発コマンド
```bash
pnpm dev        # ローカル開発サーバー
pnpm lint       # Biome チェック
pnpm test       # Vitest 単体 / Worker テスト
pnpm build      # typecheck + Vite ビルド
pnpm eval       # 決定論 Eval（28ケース）
pnpm test:e2e   # Playwright E2E
```

## たっちゃんの情報を追加する方法
- 判断軸・実体験の追記: [src/shared/owner-memory.ts](./src/shared/owner-memory.ts)
- 検索用ナレッジの追記: [src/shared/knowledge-corpus.ts](./src/shared/knowledge-corpus.ts)（詳細は [docs/guides/owner-memory.md](./docs/guides/owner-memory.md)）
- 口調・NG 表現の調整: [src/shared/tatchan-persona.ts](./src/shared/tatchan-persona.ts)

## リポジトリ・本番移行メモ
- GitHub リポジトリ名変更: `gh repo rename tatchan-bot` → `git remote set-url origin https://github.com/tatsuki-github/tatchan-bot.git`
- Cloudflare Worker 内部名・D1 `database_id` は Secrets/データ保護のため既存を維持し、Custom Domain `tatchan.app`（＋旧 `rental.tatchan.app` → `tatchan.app` 301 リダイレクト）を `wrangler.jsonc` に設定しています。
- 設計判断の記録: [docs/adr/027-tatchan-bot-personal-qa-pivot.md](./docs/adr/027-tatchan-bot-personal-qa-pivot.md)
