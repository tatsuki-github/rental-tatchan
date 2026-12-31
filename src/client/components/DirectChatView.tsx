import { type FormEvent, useCallback, useEffect, useState } from "react";
import { formatJpy } from "../../shared/billing.ts";
import {
  DIRECT_TICKET_PRICE_JPY,
  DIRECT_TICKET_REPLY_STYLES,
  DIRECT_TICKET_REPLY_STYLE_LABELS,
  DIRECT_TICKET_STATUS_LABELS,
  DIRECT_TICKET_TOPICS,
  DIRECT_TICKET_TOPIC_LABELS,
  type DirectTicketPrefill,
  type DirectTicketPublicDto,
  type DirectTicketReplyStyle,
  type DirectTicketTopic,
  MAX_TICKET_QUESTION_LENGTH,
  MAX_TICKET_SUMMARY_LENGTH,
  MIN_TICKET_QUESTION_LENGTH,
  isDirectTicketConfigDto,
  normalizeTicketCode,
} from "../../shared/direct-ticket.ts";
import type { ShiftRoleId } from "../../shared/shifts.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  CreditCardIcon,
} from "./Icons.tsx";
import { TatchanAvatar } from "./TatchanAvatar.tsx";

const LAST_TICKET_CODE_STORAGE_KEY = "rt_last_direct_ticket_code";

interface DirectChatViewProps {
  readonly prefill: DirectTicketPrefill | null;
  readonly onClearPrefill: () => void;
  readonly onNavigate: (route: AppRoute) => void;
}

function isAllowedStripeCheckoutUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "https:" && parsed.hostname === "checkout.stripe.com"
    );
  } catch {
    return false;
  }
}

function readStoredLastTicketCode(): string | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_TICKET_CODE_STORAGE_KEY);
    return raw ? normalizeTicketCode(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredLastTicketCode(code: string): void {
  try {
    window.sessionStorage.setItem(LAST_TICKET_CODE_STORAGE_KEY, code);
  } catch {
    // Ignore storage restriction errors safely.
  }
}

function formatDateTimeJa(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat("ja-JP", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return iso;
  }
}

function TicketCard({ ticket }: { readonly ticket: DirectTicketPublicDto }) {
  const badgeClass =
    ticket.status === "replied"
      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
      : ticket.status === "open"
        ? "border-sky-200 bg-sky-50 text-sky-900"
        : ticket.status === "pending_payment"
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : "border-slate-200 bg-slate-100 text-slate-700";

  return (
    <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span
            className={`rounded-full border px-2.5 py-0.5 font-semibold ${badgeClass}`}
          >
            {DIRECT_TICKET_STATUS_LABELS[ticket.status]}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
            {DIRECT_TICKET_TOPIC_LABELS[ticket.topic]}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
            {DIRECT_TICKET_REPLY_STYLE_LABELS[ticket.replyStyle]}
          </span>
        </div>
        <span className="text-[11px] text-slate-500 tabular-nums">
          {formatDateTimeJa(ticket.createdAt)}
        </span>
      </div>

      <div className="rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
        {ticket.questionText}
      </div>

      {ticket.replyText ? (
        <div className="flex items-start gap-2.5">
          <TatchanAvatar roleId={null} size="sm" />
          <div className="min-w-0 flex-1 space-y-1 rounded-2xl rounded-tl-sm border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900">
                たっちゃん本人の返信
              </span>
              {ticket.repliedAt && (
                <span className="text-[11px] text-emerald-800/80 tabular-nums">
                  {formatDateTimeJa(ticket.repliedAt)}
                </span>
              )}
            </div>
            <p className="text-sm leading-relaxed text-slate-900 whitespace-pre-wrap break-words">
              {ticket.replyText}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-600">
          {ticket.status === "pending_payment"
            ? "決済の確認中です。完了後、通常 2 営業日以内にこの画面で返信します。"
            : "受け付けました。通常 2 営業日以内にこの画面で返信します。"}
        </p>
      )}
    </article>
  );
}

export function DirectChatView({
  prefill,
  onClearPrefill,
  onNavigate,
}: DirectChatViewProps) {
  const [topic, setTopic] = useState<DirectTicketTopic>(
    prefill?.topic ?? "running",
  );
  const [replyStyle, setReplyStyle] =
    useState<DirectTicketReplyStyle>("quick_conclusion");
  const [roleId] = useState<ShiftRoleId | null>(prefill?.roleId ?? null);
  const [questionText, setQuestionText] = useState("");
  const [contextSummary, setContextSummary] = useState(prefill?.summary ?? "");
  const [showSummary, setShowSummary] = useState(
    Boolean(prefill?.summary && prefill.summary.length > 0),
  );

  const [configured, setConfigured] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [returnedFromStripe, setReturnedFromStripe] = useState(false);
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [myTickets, setMyTickets] = useState<readonly DirectTicketPublicDto[]>(
    [],
  );
  const [lookupCode, setLookupCode] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookedUpTicket, setLookedUpTicket] =
    useState<DirectTicketPublicDto | null>(null);

  const loadMyTickets = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/direct-tickets/mine", {
        cache: "no-store",
        signal,
      });
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as {
        readonly tickets?: readonly DirectTicketPublicDto[];
      };
      if (Array.isArray(data.tickets)) {
        setMyTickets(data.tickets);
      }
    } catch {
      // Ignore transient network errors on initial list read.
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const res = await fetch("/api/direct-tickets/config", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) {
          setConfigured(false);
          return;
        }
        const raw = (await res.json()) as unknown;
        setConfigured(isDirectTicketConfigDto(raw) ? raw.enabled : false);
      } catch {
        if (!controller.signal.aborted) {
          setConfigured(false);
        }
      }
    };
    void load();
    void loadMyTickets(controller.signal);

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("session_id")) {
        setReturnedFromStripe(true);
        setIssuedCode(readStoredLastTicketCode());
      }
    }

    return () => controller.abort();
  }, [loadMyTickets]);

  const handleCopyIssuedCode = async () => {
    if (!issuedCode || typeof navigator?.clipboard?.writeText !== "function") {
      return;
    }
    try {
      await navigator.clipboard.writeText(issuedCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleCheckout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const trimmed = questionText.trim();
    if (Array.from(trimmed).length < MIN_TICKET_QUESTION_LENGTH) {
      setFormError(
        `相談内容は${MIN_TICKET_QUESTION_LENGTH}文字以上で入力してください。`,
      );
      return;
    }
    if (Array.from(trimmed).length > MAX_TICKET_QUESTION_LENGTH) {
      setFormError(
        `相談内容は${MAX_TICKET_QUESTION_LENGTH}文字以内で入力してください。`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/direct-tickets/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          replyStyle,
          roleId,
          questionText: trimmed,
          contextSummary: showSummary ? contextSummary.trim() : "",
        }),
      });
      const raw = (await res.json().catch(() => null)) as {
        readonly url?: string;
        readonly ticketCode?: string;
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok) {
        setFormError(
          raw?.error?.message ??
            "決済画面の準備に失敗しました。時間をおいてお試しください。",
        );
        return;
      }
      if (!raw?.url || !isAllowedStripeCheckoutUrl(raw.url)) {
        setFormError(
          "決済画面のURLを確認できませんでした。時間をおいてお試しください。",
        );
        return;
      }
      if (raw.ticketCode) {
        writeStoredLastTicketCode(raw.ticketCode);
      }
      onClearPrefill();
      window.location.assign(raw.url);
    } catch {
      setFormError(
        "通信に失敗しました。ネットワーク環境を確認してお試しください。",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLookupError(null);
    setLookedUpTicket(null);
    const normalized = normalizeTicketCode(lookupCode);
    if (!normalized) {
      setLookupError("確認コードは DT-XXXX-XXXX の形式で入力してください。");
      return;
    }
    setLookupLoading(true);
    try {
      const res = await fetch("/api/direct-tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketCode: normalized }),
      });
      const raw = (await res.json().catch(() => null)) as {
        readonly ticket?: DirectTicketPublicDto;
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok || !raw?.ticket) {
        setLookupError(
          raw?.error?.message ?? "該当する相談が見つかりませんでした。",
        );
        return;
      }
      setLookedUpTicket(raw.ticket);
    } catch {
      setLookupError("通信に失敗しました。少し時間をおいてお試しください。");
    } finally {
      setLookupLoading(false);
    }
  };

  const questionLength = Array.from(questionText.trim()).length;

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-2xl space-y-5">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>チャットに戻る</span>
        </button>

        <header className="flex items-start gap-3">
          <TatchanAvatar roleId={null} size="lg" />
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs font-semibold text-emerald-800">
              メールアドレス不要・1回 {formatJpy(DIRECT_TICKET_PRICE_JPY)}
              （自動更新なし）
            </p>
            <h2 className="heading-tight text-2xl font-bold text-slate-900">
              たっちゃん本人に直接相談する
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              AI
              ではなく本人が目を通して、1問1答で返信します。返信はこの画面に届くので、メール入力は不要です。
            </p>
          </div>
        </header>

        {returnedFromStripe && (
          <section
            aria-label="受付完了のお知らせ"
            className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5"
          >
            <div className="flex items-center gap-2 text-emerald-950">
              <CheckIcon className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold">
                お申し込みありがとうございます
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-emerald-900">
              決済の確認が完了次第、下の「届いた返信を見る」に表示されます（通常
              2 営業日以内に返信）。
            </p>
            {issuedCode && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5">
                <span className="text-xs font-semibold text-slate-600">
                  確認コード:
                </span>
                <code className="font-mono text-sm font-bold tracking-wider text-slate-900">
                  {issuedCode}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyIssuedCode();
                  }}
                  className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  {copiedCode ? (
                    <>
                      <CheckIcon className="h-3.5 w-3.5" />
                      <span>コピー済み</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="h-3.5 w-3.5" />
                      <span>コピー</span>
                    </>
                  )}
                </button>
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-emerald-900/80">
              別のスマホやブラウザから見るときは、この確認コードを控えておくと照会できます。
            </p>
          </section>
        )}

        <section className="surface-card space-y-5 rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6">
          <form
            onSubmit={(event) => {
              void handleCheckout(event);
            }}
            noValidate
            className="space-y-5"
          >
            <fieldset className="relative space-y-2.5">
              <legend className="text-sm font-bold text-slate-900">
                1. 相談のテーマ
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {DIRECT_TICKET_TOPICS.map((item) => {
                  const selected = topic === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setTopic(item.value)}
                      className={`flex min-h-14 flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                          : "border-slate-200 bg-white text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/40"
                      }`}
                    >
                      <span className="text-sm font-bold">{item.label}</span>
                      <span className="mt-0.5 text-[11px] text-slate-600">
                        {item.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="relative space-y-2.5">
              <legend className="text-sm font-bold text-slate-900">
                2. どんな返し方が合いそう？
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {DIRECT_TICKET_REPLY_STYLES.map((item) => {
                  const selected = replyStyle === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setReplyStyle(item.value)}
                      className={`flex h-full min-h-14 flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                          : "border-slate-200 bg-white text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/40"
                      }`}
                    >
                      <span className="text-xs font-bold">{item.label}</span>
                      <span className="mt-0.5 text-[11px] leading-snug text-slate-600">
                        {item.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="dt-question"
                  className="text-sm font-bold text-slate-900"
                >
                  3. 相談したいこと（{MIN_TICKET_QUESTION_LENGTH}〜
                  {MAX_TICKET_QUESTION_LENGTH}文字）
                </label>
                <span className="text-xs tabular-nums text-slate-500">
                  {questionLength} / {MAX_TICKET_QUESTION_LENGTH}
                </span>
              </div>
              <textarea
                id="dt-question"
                rows={4}
                required
                maxLength={MAX_TICKET_QUESTION_LENGTH}
                value={questionText}
                onChange={(event) => setQuestionText(event.target.value)}
                placeholder="例：10kmレースの2週間前ですが、水曜の1000mを4本にするか6本にするか迷っています。今週の疲労はやや残っています。"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            {showSummary && (
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dt-summary"
                    className="text-xs font-bold text-slate-700"
                  >
                    チャットから添付する参考メモ（編集・削除できます）
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setContextSummary("");
                      setShowSummary(false);
                      onClearPrefill();
                    }}
                    className="min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-600 underline hover:text-slate-900"
                  >
                    外す
                  </button>
                </div>
                <textarea
                  id="dt-summary"
                  rows={4}
                  maxLength={MAX_TICKET_SUMMARY_LENGTH}
                  value={contextSummary}
                  onChange={(event) => setContextSummary(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            )}

            <ul className="space-y-1 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
              <li>
                ・1回 {formatJpy(DIRECT_TICKET_PRICE_JPY)}
                （税込・単発決済・自動更新なし）の 1問1答 です。
              </li>
              <li>
                ・氏名・住所・電話番号・メールアドレス等の個人情報は入力しないでください。
              </li>
              <li>
                ・相談内容と返信は作成から 30
                日後に自動削除されます（メール・カード情報は保存しません）。
              </li>
              <li>
                ・通常 2
                営業日以内に返信します。対応不可やシステム障害時は全額返金いたします。
              </li>
            </ul>

            {formError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {formError}
              </p>
            )}

            {configured === false ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
                本人に直接相談（¥100）は現在準備中です。無料チャットはそのままお使いいただけます。特商法開示請求や不具合連絡は{" "}
                <button
                  type="button"
                  onClick={() => onNavigate("/request")}
                  className="font-semibold underline"
                >
                  お問い合わせ・依頼窓口
                </button>{" "}
                をご利用ください。
              </p>
            ) : (
              <button
                type="submit"
                disabled={submitting || configured === null}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <CreditCardIcon className="h-4 w-4 shrink-0" />
                <span>
                  {submitting
                    ? "決済画面を準備中..."
                    : `${formatJpy(DIRECT_TICKET_PRICE_JPY)} で本人に相談する（単発・自動更新なし）`}
                </span>
              </button>
            )}
          </form>
        </section>

        <section
          aria-label="届いた返信を見る"
          className="surface-card space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              届いた返信を見る
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              この端末で送った相談は自動で表示されます。別の端末からは確認コード（DT-XXXX-XXXX）で確認できます。
            </p>
          </div>

          {myTickets.length > 0 && (
            <div className="space-y-3">
              {myTickets.map((ticket) => (
                <TicketCard key={ticket.id} ticket={ticket} />
              ))}
            </div>
          )}

          <form
            onSubmit={(event) => {
              void handleLookup(event);
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <label htmlFor="dt-lookup-code" className="sr-only">
              確認コード
            </label>
            <input
              id="dt-lookup-code"
              type="text"
              value={lookupCode}
              onChange={(event) => setLookupCode(event.target.value)}
              placeholder="確認コード（例: DT-ABCD-2345）"
              className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm uppercase text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              {lookupLoading ? "照会中..." : "コードで確認"}
            </button>
          </form>

          {lookupError && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {lookupError}
            </p>
          )}
          {lookedUpTicket && <TicketCard ticket={lookedUpTicket} />}
        </section>

        <AppFooter currentRoute="/direct" onNavigate={onNavigate} />
      </div>
    </main>
  );
}
