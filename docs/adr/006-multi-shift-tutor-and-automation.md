# ADR-006: 「家庭教師」「仕組み化担当」シフト稼働化と共通ハイブリッド基盤

- **ステータス**: Accepted
- **日付**: 2026-12-28

## コンテキスト

ADR-005 で選択式ガイドチャット UI への移行が完了したことで、準備中だった残り 2 シフト（「家庭教師のたっちゃん」「仕組み化担当のたっちゃん」）も同じ体験・品質基準で稼働させる基盤が整った。3 シフト化にあたり、Gemini API 呼び出し処理・レート制限・チャットステートマシンの重複を避けつつ、既存の `running-coach` 契約を破壊しない設計が必要となった。

## 決定

1. **全 3 シフトをハイブリッド生成（Gemini REST API + 内蔵ルールベース）で稼働化**
   - `POST /api/shifts/whyly-tutor`: 学年区分（小学生〜高校生）× 5 教科 × 単元 × つまずき方 × 解説スタイル × 補足から、「つまずきの正体・原理・3 ステップ解説・折りたたみ式確認ミニ問題・次の 1 問・一言」を返す。
   - `POST /api/shifts/automation-engineer`: 課題ジャンル × チーム規模 × 今のやり方 × 困りごと × 技術スタイル × 予算方針 × 補足から、「方針・推奨最小構成・3 ステップ導入ロードマップ・注意点・今日 15 分の最初の一歩・一言」を返す。
   - `POST /api/shifts/running-coach` および `src/shared/running-coach.ts` の契約は非破壊で維持する。
2. **共通基盤の抽出**
   - `src/shared/shift-common.ts`: 生成モード型・`ValidationResult<T>`・軽量ランタイム型ガードを集約し、新規ドメインが `running-coach.ts` に依存しない構成とする。
   - `src/worker/gemini-client.ts`: タイムアウト・JSON フェンス除去・ランタイムスキーマ検証を `callGeminiJson` に共通化する。
   - `src/worker/index.ts`: `createShiftHandler` で JSON 検証・バリデーション・共有 IP レート制限（10回/10分、`/api/shifts/*` 共通バケット）を統一する。
3. **統合マルチロールチャットステートマシン（`src/shared/shift-chat.ts`）**
   - 従来の `running-coach-chat.ts` を置き換え、3 シフトを判別共用体 `ChatDeliverable` / `ShiftGenerateEffect` で統合管理する。
   - 既存の遷移元ステップガード・`AbortController` 競合防御・自由入力オンデマンド展開・1 つ戻る（Undo）・ワンタップ微調整（軽めにする / やさしく言い換える / シンプルにする）を全 3 シフトに横展開する。

## 結果・トレードオフ

- **メリット**: API キー未設定でも全 3 シフトが即座に動作し、API キー設定時は統一ガード付きで Gemini 生成に切り替わる。IP レート制限を共有することでエンドポイント切替によるコスト上限回避を防げる。
- **トレードオフ**: 共有レート制限は引き続き単一 Cloudflare Workers isolate 内のインメモリ保護にとどまる。トラフィック増加時は Cloudflare Rate Limiting Rules や KV / Durable Objects への移行を検討する。

## 関連

- [ADR-003: 1号機「陸上コーチのたっちゃん」MVP の構造化納品とハイブリッド生成設計](003-running-coach-mvp.md)
- [ADR-005: 選択式ガイドチャット UI への移行](005-choice-driven-chat-ui.md)
