# 最初の10人に届ける 1役割・1URL 発信キット

「レンタルたっちゃん」全体を紹介するより、**1つの役割・1つの課題**に絞って専用 URL をシェアする方が圧倒的に初回利用・リピート・直接依頼につながります。

## 役割別・直リンクと投稿文テンプレート

### 1. 陸上コーチ（`?role=running-coach`）
- URL: `https://rental.tatchan.app/?role=running-coach`
- 投稿案（X / ランナー仲間向け）:

> 10kmやハーフの「目標タイム・週回数・疲れ具合」をタップで選ぶだけで、目安ペースと「1回休むなら何を残すか」まで入った週間メニューが出るツールを作りました。
>
> いったん6問のさくっと版から試せます（登録なし・無料）。
> https://rental.tatchan.app/?role=running-coach

### 2. 家庭教師（`?role=whyly-tutor`）
- URL: `https://rental.tatchan.app/?role=whyly-tutor`
- 投稿案（中学生・保護者向け）:

> 答えをすぐ出すんじゃなくて「そもそも何を聞かれてる問題か」から一緒にほどく中学生向けの学習ガイドを作りました。
>
> 4問タップするだけでも整理できます（登録なし・無料・履歴も残しません）。
> https://rental.tatchan.app/?role=whyly-tutor

### 3. 仕組み化担当（`?role=automation-engineer`）
- URL: `https://rental.tatchan.app/?role=automation-engineer`
- 投稿案（地域運営・事務作業・開発者向け）:

> 紙や手作業の集計・連絡を「いきなり有料ツールを入れずに、まずどこだけ削るか」で整理できる壁打ちツールを作りました。
>
> 5問タップするだけで最小の進め方メモが出ます（登録なし・無料）。
> https://rental.tatchan.app/?role=automation-engineer

### 4. 相談役（`?role=life-counselor`）
- URL: `https://rental.tatchan.app/?role=life-counselor`
- 投稿案:

> 答えを押し付けずに、モヤモヤや選択肢を頭の中で並べるためだけの整理ノートを作りました。
>
> 今日は決めきれなくても、いったん並べるだけでOKです（登録なし・無料・履歴は残しません）。
> https://rental.tatchan.app/?role=life-counselor

## 最初の10人で見る指標（`pnpm telemetry:report`）
1. **役割別の完了率 & `step_back` が多い質問** → 離脱している質問をさらに絞る。
2. **`sample_previewed` & `intake_depth_changed`** → さくっと版と詳細版の使われ方を確認。
3. **`feedback_submitted` の不満理由 TOP3** → プロンプトとルールベース回答をピンポイント改善。
4. **`pricing_viewed` → `checkout_clicked`（月額 / 30日パス） / `tip_page_viewed` / `request_submitted`** → どの導線が最初に反応するかを見て磨く。
