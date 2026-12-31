import { PLUS_PLAN, formatJpy } from "./billing.ts";

export const LEGAL_META = {
  serviceName: "レンタルたっちゃん",
  serviceUrl: "https://rental.tatchan.app",
  operatorName: "土山竜輝",
  contactEmail: "contact@tatchan.app",
  supportHours: "平日 10:00〜18:00（メール窓口のみ・通常 2 営業日以内に返信）",
  establishedDate: "2026年12月29日",
  statementDescriptor: "RENTAL TATCHAN",
} as const;

export interface LegalKeyValueItem {
  readonly label: string;
  readonly value: string;
}

export interface LegalSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

export const TOKUSHOHO_ITEMS: readonly LegalKeyValueItem[] = [
  { label: "販売業者", value: LEGAL_META.operatorName },
  { label: "運営統括責任者", value: LEGAL_META.operatorName },
  {
    label: "所在地",
    value:
      "請求があり次第、遅滞なく開示いたします（下記メールアドレスまでご連絡ください）",
  },
  {
    label: "電話番号",
    value:
      "請求があり次第、遅滞なく開示いたします（下記メールアドレスまでご連絡ください）",
  },
  { label: "メールアドレス", value: LEGAL_META.contactEmail },
  { label: "お問い合わせ受付時間", value: LEGAL_META.supportHours },
  {
    label: "販売価格",
    value: `${PLUS_PLAN.name}：月額 ${formatJpy(PLUS_PLAN.priceJpy)}（税込・自動更新）または 30日パス ${formatJpy(PLUS_PLAN.priceJpy)}（税込・単発買い切り・自動更新なし）。応援チップ（投げ銭・任意・単発）：¥300 / ¥500 / ¥1,000 / ¥3,000（税込・対価や見返りの提供はありません）。詳細は各ページ（/pricing・/tip）に記載します。`,
  },
  {
    label: "商品代金以外の必要料金",
    value: "なし（インターネット接続料金・通信料はお客様のご負担となります）",
  },
  {
    label: "支払方法",
    value:
      "クレジットカード・デビットカード（Visa / Mastercard / JCB / American Express 等・Stripe 経由）",
  },
  {
    label: "支払時期",
    value:
      "Plus は初回申込時に即時決済され、以降1か月ごとの更新日に自動決済されます。応援チップ（投げ銭）は申込時の単発決済のみで、自動更新はありません。",
  },
  {
    label: "役務の提供時期",
    value: `決済完了後、ただちに ${PLUS_PLAN.name} の機能をご利用いただけます。`,
  },
  {
    label: "申込有効期限・契約期間",
    value:
      "申込期限はありません。1か月単位の自動更新契約で、最低利用期間・回数縛りはありません。",
  },
  {
    label: "解約・キャンセル・返金（特約）",
    value:
      "料金プランページ（/pricing）の「プランを管理・解約する」（Stripe の契約管理画面）からいつでも解約できます。次回更新日時の前（目安：日本時間の前日）までに解約手続きを完了いただくと、次回以降の課金が停止され、お支払い済みの請求期間終了まで引き続き利用できます。応援チップ（投げ銭）は単発決済のため解約手続きは不要です。デジタルサービスおよび任意応援の性質上、決済完了後の返金および日割り返金は原則お受けできません（当方のシステム障害等の事由による場合を除きます）。通信販売のため、特定商取引法上のクーリングオフ制度は適用されません。",
  },
  {
    label: "動作環境",
    value:
      "最新版の Google Chrome / Safari / Microsoft Edge / Firefox（スマートフォン・タブレット・PC）",
  },
];

export const FINAL_CONFIRMATION_ITEMS: readonly LegalKeyValueItem[] = [
  {
    label: "契約種別・分量",
    value: `${PLUS_PLAN.name}（月額自動更新 または 30日パス買い切り・1アカウント）`,
  },
  {
    label: "販売価格（税込）",
    value: `月額 ${formatJpy(PLUS_PLAN.priceJpy)}（消費税込み・追加料金なし）`,
  },
  {
    label: "支払時期・方法",
    value:
      "申込時に初回決済、以降1か月ごとの更新日（月末申込時は月末日）に自動決済 ／ クレジットカード（Stripe）",
  },
  { label: "提供時期", value: "決済完了後、すぐにご利用いただけます" },
  { label: "申込期限・最低期間", value: "申込期限なし・最低利用期間なし" },
  {
    label: "解約・返金条件",
    value:
      "次回更新日時の前（目安：日本時間の前日）までに「プランを管理・解約する」からいつでも停止可能。残りの期間終了まで利用でき、日割り返金はありません。",
  },
];

export const BILLING_FAQ_ITEMS: readonly {
  readonly q: string;
  readonly a: string;
}[] = [
  {
    q: "自動更新が不安なのですが、1回きりの利用はできますか？",
    a: "はい。料金プランページから「30日パス（¥480 税込・自動更新なし）」を選べます。決済後30日間 Plus を利用でき、期限が来ると自動で無料プランへ戻ります。",
  },
  {
    q: "いつでも解約できますか？",
    a: "はい。ご契約後は料金プランページの「プランを管理・解約する」から Stripe の管理画面を開き、いつでも解約予約ができます。次回更新日時の前（目安：日本時間の前日）までに手続きすれば翌月以降は課金されず、支払い済みの期間終了まで引き続き使えます。",
  },
  {
    q: "カード情報やメールアドレスはどこに保存されますか？",
    a: "カード情報・請求先メールアドレス・請求先住所は Stripe 側でのみ安全に管理され、レンタルたっちゃんのデータベース（Cloudflare D1）には保存しません。",
  },
  {
    q: "スマホを変えたり別ブラウザで開いたらプランはどうなりますか？",
    a: "料金プランページで「引き継ぎコード（RTCH-…）」を発行して控えておけば、新しい端末や別のブラウザでも Plus の利用権限をそのまま引き継げます。",
  },
  {
    q: "無料プランのまま AI の回数制限を使い切ったらどうなりますか？",
    a: "エラーで止まらず、無料の「基本パターン作成」へ自動で切り替わり、引き続き設計メモの作成・コピー・印刷・共有が使えます。",
  },
  {
    q: "日割り返金やクーリングオフはありますか？",
    a: "通信販売およびデジタルサービスの性質上、原則として返金・日割り返金・クーリングオフは適用されません（当方のシステム障害などによる場合を除きます）。まずは無料プランで十分お試しいただいてからご検討ください。",
  },
  {
    q: "使い方が分からない・不具合を見つけたら？",
    a: "特定商取引法に基づく表記ページ（/tokutei）に記載のメールアドレスまでご連絡ください。",
  },
];

export const TERMS_SECTIONS: readonly LegalSection[] = [
  {
    heading: "1. サービスの性質と免責",
    paragraphs: [
      `${LEGAL_META.serviceName}（以下「本サービス」）は、運営者（${LEGAL_META.operatorName}）の経験・判断基準に基づく AI ガイドおよび本人への直接相談受付を提供するサービスです。`,
      "本サービスの回答は情報整理・壁打ちのための参考情報であり、医療・心理診断・法律・金融・税務などの専門助言ではありません。体調の悪化や緊急性のある課題については、医療機関や各専門窓口へのご相談を優先してください。",
    ],
  },
  {
    heading: "2. 有料プラン（Plus）と決済・解約",
    paragraphs: [
      `${PLUS_PLAN.name} は Stripe を利用した 1 か月単位の自動更新プラン（月額 ${formatJpy(PLUS_PLAN.priceJpy)} 税込）です。最低利用期間はありません。`,
      "解約予約は料金プランページ（/pricing）の「プランを管理・解約する」からいつでも手続きでき、支払い済みの期間終了までご利用いただけます。デジタルサービスの性質上、日割り返金・クーリングオフは原則適用されません。",
      "未成年の利用者が有料プランを申し込む場合は、必ず保護者（法定代理人）の同意を得てください。",
    ],
  },
  {
    heading: "3. 応援チップ（投げ銭）",
    paragraphs: [
      "応援チップ（/tip）は、本サービスの運営・開発を応援いただくための任意の単発決済（税込 ¥300 / ¥500 / ¥1,000 / ¥3,000）です。自動更新はなく、特別な機能や個別対応などの対価・見返りの提供を伴うものではありません（寄附金控除等の対象にもなりません）。",
      "性質上、決済完了後の返金・キャンセルは原則お受けできません（当方のシステム障害等の事由による場合を除きます）。未成年の利用者が行う場合は、必ず保護者（法定代理人）の同意を得てください。",
    ],
  },
  {
    heading: "4. 禁止事項と利用制限",
    paragraphs: [
      "不正アクセス、大量自動送信（スパム）、AI への不正な操作・指示、第三者の個人情報・機密情報の無断送信、法令または公序良俗に反する利用を禁止します。必要に応じて利用制限を行う場合があります。",
    ],
  },
  {
    heading: "5. 規約の変更・お問い合わせ",
    paragraphs: [
      "必要に応じて本規約を改定することがあります。重要な変更がある場合は本サービス上で周知します。",
      `お問い合わせ先: ${LEGAL_META.contactEmail}（${LEGAL_META.supportHours}）`,
    ],
  },
];

export const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    heading: "1. 個人情報を極力持たない設計",
    paragraphs: [
      "本サービスはログイン不要で利用でき、データベース（Cloudflare D1）に氏名・メールアドレス・住所・カード情報・相談本文を保存しません。",
      "端末の見分け方には、ログイン不要で使える安全な仕組み（署名付き HttpOnly Cookie: rt_guest）と、元の値が分からない形に変換した匿名ID・引き継ぎコードのみを使用します。",
    ],
  },
  {
    heading: "2. AI 生成時の外部送信（Google Gemini）",
    paragraphs: [
      "AI 生成が有効な環境で個別作成を実行する際、選択内容および自由入力テキストを Google の AI（Gemini API）へ送信します。未設定時・不具合時・日次枠超過時は無料の基本パターン作成へ自動で切り替え、外部送信は行いません。",
      "アクセス記録や改善のための集計には、個人情報・自由入力本文を含めません。",
    ],
  },
  {
    heading: "3. 決済処理（Stripe）",
    paragraphs: [
      "有料プランおよび応援チップ（投げ銭）のお支払い・領収書発行・解約手続きは Stripe が処理します。カード番号や請求先メールアドレスは Stripe 側のみで管理され、本サービスのサーバーやデータベースには保存されません（応援チップは金額・選択式ひとこと区分・対象役割等の匿名情報のみ保持します）。",
    ],
  },
  {
    heading: "4. この端末への相談履歴保存（希望時のみ）",
    paragraphs: [
      "相談履歴の保存（お使いのブラウザ内）は最初はオフです。利用者がオンにした場合のみ端末内に保存され、外部サーバーへは送信されません。",
    ],
  },
  {
    heading: "5. お問い合わせ・開示請求",
    paragraphs: [
      `本ポリシーや情報開示に関するお問い合わせは、${LEGAL_META.contactEmail} までご連絡ください。`,
    ],
  },
];
