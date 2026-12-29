# ADR-021: デフォルト Gemini モデルの `gemini-3.5-flash-lite` 移行と非対応 `temperature` の除去

- **ステータス**: Accepted
- **日付**: 2026-12-29

## コンテキスト

`GEMINI_API_KEY` を GitHub Actions Secrets に登録して [eval-live.yml](../../.github/workflows/eval-live.yml) を初回手動実行したところ（Run `52463605693`）、決定論 eval は 20 / 20 通過した一方、ライブ Gemini eval が 4 シフトすべてで HTTP `404` となり失敗した。

- `DEFAULT_GEMINI_MODEL`（`src/worker/gemini-client.ts`）に指定していた `gemini-2.5-flash` は Google AI Studio で非推奨化されており、新規プロジェクト / 新規 API キーでは `404` を返す。
- `wrangler.jsonc` に `GEMINI_MODEL` の指定がなく、本番環境でも API キー世代によっては `gemini_fallback` でサイレントにルールベース応答へ退避し得る状態だった。

## 決定

1. **デフォルトモデルを `gemini-3.5-flash-lite` に更新**（`src/worker/gemini-client.ts`）
   - Google 公式の `gemini-2.5-flash` 移行先であり、Free Tier 対応かつ有料枠も低単価（100 万トークンあたり入力 USD 0.30 / 出力 USD 2.50）。
   - 候補とした `gemini-3.8-flash` は 2027-01-01 以降に標準単価（USD 1.50 / USD 7.50）へ上がるため、常時公開デモ・個人運用サービスのコスト効率を優先して不採用。
   - `src/worker/running-coach-ai.ts` は `DEFAULT_GEMINI_MODEL` を再エクスポートしているため自動追従する。
2. **`generationConfig.temperature` を除去**
   - `gemini-3.5-flash-lite` はカスタム `temperature` / `top-p` / `top-k` を非サポート（指定しても無視）のため、`responseMimeType: "application/json"` のみ送信する最小構成へ整理。
3. **キャッシュキー互換性とロールバック**
   - `src/worker/index.ts` の `computePresetCacheKey` は `resolvedModel` をハッシュに含むため、旧 `gemini-2.5-flash` のキャッシュとは衝突せず自動的に新規キーへ切り替わる。
   - 問題発生時はコード変更なしで Cloudflare Workers / GitHub Actions の環境変数 `GEMINI_MODEL` を上書きして即時切替・ロールバックできる。

## 結果・トレードオフ

- 新規 API キーでも 404 フォールバックせず、全 4 シフトでライブ Gemini 生成と週次 `eval-live.yml` 監視が機能する。
- コミット・プッシュ後に `eval-live.yml` を再実行して、4 シフトすべて `200` + スキーマ検証・セーフティガードレール通過を最終確認する。
- 本番でより高品質な推論が必要になった場合は、環境変数 `GEMINI_MODEL=gemini-3.8-flash` へ切り替える余地を残す。
