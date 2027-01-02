import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  DIRECT_TICKET_PRICE_JPY,
  DIRECT_TICKET_REPLY_STYLES,
  DIRECT_TICKET_REPLY_STYLE_LABELS,
  DIRECT_TICKET_STATUS_LABELS,
  type DirectTicketPublicDto,
  type DirectTicketReplyStyle,
  MAX_TICKET_QUESTION_LENGTH,
  MIN_TICKET_QUESTION_LENGTH,
  isDirectTicketConfigDto,
} from "../../shared/direct-ticket.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  CreditCardIcon,
} from "./Icons.tsx";

const LAST_TICKET_CODE_STORAGE_KEY = "rt_last_direct_ticket_code";

interface DirectChatViewProps {
  readonly prefillQuestion: string | null;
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

function readStoredTicketCode(): string | null {
  try {
    return window.sessionStorage.getItem(LAST_TICKET_CODE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveStoredTicketCode(code: string): void {
  try {
    window.sessionStorage.setItem(LAST_TICKET_CODE_STORAGE_KEY, code);
  } catch {
    // Ignore storage errors (private browsing, etc.).
  }
}

function formatDateJa(iso: string | null): string {
  if (!iso) {
    return "";
  }
  try {
    return new Date(iso).toLocaleDateString("ja-JP", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

function TicketStatusBadge({
  status,
}: {
  readonly status: DirectTicketPublicDto["status"];
}) {
  const tone =
    status === "replied"
      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
      : status === "open"
        ? "border-sky-300 bg-sky-50 text-sky-900"
        : status === "refunded"
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-slate-300 bg-slate-100 text-slate-700";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tone}`}
    >
      {DIRECT_TICKET_STATUS_LABELS[status]}
    </span>
  );
}

function TicketCard({ ticket }: { readonly ticket: DirectTicketPublicDto }) {
  return (
    <article className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <TicketStatusBadge status={ticket.status} />
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
            {DIRECT_TICKET_REPLY_STYLE_LABELS[ticket.replyStyle]}
          </span>
        </div>
        <span className="text-[11px] text-slate-500">
          {formatDateJa(ticket.paidAt ?? ticket.createdAt)}
        </span>
      </div>

      <div className="space-y-1">
        <p className="text-[11px] font-semibold text-slate-500">あなたの質問</p>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-900">
          {ticket.questionText}
        </p>
      </div>

      {ticket.replyText ? (
        <div className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-emerald-900">
              たっちゃんからの返信
            </p>
            {ticket.repliedAt && (
              <span className="text-[11px] text-emerald-800">
                {formatDateJa(ticket.repliedAt)}
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-900">
            {ticket.replyText}
          </p>
        </div>
      ) : ticket.status === "open" ? (
        <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          お支払いを確認しました。通常2営業日以内にこの画面へ返信が表示されます。
        </p>
      ) : null}

      <p className="text-[11px] text-slate-500">
        {formatDateJa(ticket.expiresAt)} ごろに自動で削除されます。
      </p>
    </article>
  );
}

export function DirectChatView({
  prefillQuestion,
  onClearPrefill,
  onNavigate,
}: DirectChatViewProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [questionText, setQuestionText] = useState(() =>
    (prefillQuestion ?? "").slice(0, MAX_TICKET_QUESTION_LENGTH),
  );
  const [replyStyle, setReplyStyle] =
    useState<DirectTicketReplyStyle>("quick_conclusion");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [returnedFromCheckout, setReturnedFromCheckout] = useState(false);
  const [lastTicketCode, setLastTicketCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMemo, setCopiedMemo] = useState(false);

  const [myTickets, setMyTickets] = useState<readonly DirectTicketPublicDto[]>(
    [],
  );
  const [loadingMine, setLoadingMine] = useState(true);

  const [lookupCode, setLookupCode] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] =
    useState<DirectTicketPublicDto | null>(null);

  useEffect(() => {
    if (prefillQuestion !== null) {
      setQuestionText(prefillQuestion.slice(0, MAX_TICKET_QUESTION_LENGTH));
      onClearPrefill();
    }
  }, [prefillQuestion, onClearPrefill]);

  const loadMine = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/direct-tickets/mine", {
        cache: "no-store",
        signal,
      });
      if (!res.ok) {
        return;
      }
      const raw = (await res.json()) as {
        readonly tickets?: readonly DirectTicketPublicDto[];
      };
      if (Array.isArray(raw.tickets)) {
        setMyTickets(raw.tickets);
      }
    } catch {
      // Ignore abort/network errors gracefully.
    } finally {
      if (!signal?.aborted) {
        setLoadingMine(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    if (params?.has("session_id")) {
      setReturnedFromCheckout(true);
      setLastTicketCode(readStoredTicketCode());
    }

    const loadConfig = async () => {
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

    void loadConfig();
    void loadMine(controller.signal);

    return () => controller.abort();
  }, [loadMine]);

  const handleCheckoutSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const trimmed = questionText.trim();
    const len = Array.from(trimmed).length;
    if (len < MIN_TICKET_QUESTION_LENGTH) {
      setFormError(
        `質問内容は${MIN_TICKET_QUESTION_LENGTH}文字以上で入力してください。`,
      );
      return;
    }
    if (len > MAX_TICKET_QUESTION_LENGTH) {
      setFormError(
        `質問内容は${MAX_TICKET_QUESTION_LENGTH}文字以内で入力してください。`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/direct-tickets/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "other",
          replyStyle,
          questionText: trimmed,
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
      if (typeof raw.ticketCode === "string" && raw.ticketCode.length > 0) {
        saveStoredTicketCode(raw.ticketCode);
      }
      window.location.assign(raw.url);
    } catch {
      setFormError(
        "通信に失敗しました。ネットワーク環境を確認してお試しください。",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (
      !lastTicketCode ||
      typeof navigator?.clipboard?.writeText !== "function"
    ) {
      return;
    }
    try {
      await navigator.clipboard.writeText(lastTicketCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failures safely.
    }
  };

  const handleCopyMemo = async () => {
    if (
      !lastTicketCode ||
      typeof navigator?.clipboard?.writeText !== "function"
    ) {
      return;
    }
    const memoText = [
      "たっちゃんBot（本人に直接聞く）",
      `確認コード: ${lastTicketCode}`,
      "確認URL: https://tatchan.app/direct",
      "※ 作成から30日後に自動削除されます",
    ].join("\n");
    try {
      await navigator.clipboard.writeText(memoText);
      setCopiedMemo(true);
      window.setTimeout(() => setCopiedMemo(false), 2000);
    } catch {
      // Ignore clipboard failures safely.
    }
  };

  const handleLookupSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    const trimmed = lookupCode.trim();
    if (!trimmed) {
      setLookupError("確認コード（DT-XXXX-XXXX）を入力してください。");
      return;
    }
    setLookupLoading(true);
    try {
      const res = await fetch("/api/direct-tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketCode: trimmed }),
      });
      const raw = (await res.json().catch(() => null)) as {
        readonly ticket?: DirectTicketPublicDto;
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok || !raw?.ticket) {
        setLookupError(
          raw?.error?.message ??
            "該当する質問が見つかりませんでした（作成から30日で自動削除されます）。",
        );
        return;
      }
      setLookupResult(raw.ticket);
    } catch {
      setLookupError(
        "通信に失敗しました。ネットワーク環境を確認してお試しください。",
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const questionLength = Array.from(questionText).length;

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

        <header className="space-y-2">
          <h2 className="heading-tight text-2xl font-bold text-slate-900">
            たっちゃん本人に直接聞く（1回 ¥{DIRECT_TICKET_PRICE_JPY}）
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Bot
            の公開情報になかった質問を、たっちゃん本人に1問1答で聞けます。メール登録やアカウント作成は不要で、返信はこの画面に届きます。
          </p>
        </header>

        {returnedFromCheckout && (
          <section
            aria-live="polite"
            className="space-y-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950"
          >
            <p className="font-bold">お申し込みを受け付けました</p>
            <p className="text-xs leading-relaxed text-emerald-900">
              お支払い確認後、通常2営業日以内に下の「届いた返信を見る」に表示されます。
            </p>
            {lastTicketCode && (
              <div className="space-y-2 rounded-xl border border-emerald-200 bg-white px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    確認コード:
                  </span>
                  <code className="font-mono text-sm font-bold tracking-wider text-slate-900">
                    {lastTicketCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyCode();
                    }}
                    className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    {copiedCode ? (
                      <>
                        <CheckIcon className="h-3 w-3" />
                        <span>コピー済み</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="h-3 w-3" />
                        <span>コピー</span>
                      </>
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyMemo();
                  }}
                  className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:w-auto"
                >
                  {copiedMemo ? (
                    <>
                      <CheckIcon className="h-3.5 w-3.5 text-emerald-700" />
                      <span>メモ用テキストをコピー済み</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="h-3.5 w-3.5" />
                      <span>コード＋確認URLをメモ用にコピー</span>
                    </>
                  )}
                </button>
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-emerald-900">
              別のスマホやブラウザから見直す場合は、この確認コードを控えておいてください。
            </p>
          </section>
        )}

        <section className="surface-card space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6">
          <form onSubmit={handleCheckoutSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="direct-question-input"
                  className="text-sm font-bold text-slate-900"
                >
                  聞きたいこと
                </label>
                <span className="text-[11px] tabular-nums text-slate-500">
                  {questionLength} / {MAX_TICKET_QUESTION_LENGTH}文字
                </span>
              </div>
              <textarea
                id="direct-question-input"
                rows={4}
                maxLength={MAX_TICKET_QUESTION_LENGTH}
                value={questionText}
                onChange={(event) => setQuestionText(event.target.value)}
                placeholder="例：10km 34分切りを狙うときのポイント練習の配分を教えてください"
                className="w-full resize-y rounded-2xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-bold text-slate-900">
                返し方の好み（任意）
              </legend>
              <div className="flex flex-wrap gap-2">
                {DIRECT_TICKET_REPLY_STYLES.map((style) => {
                  const selected = replyStyle === style.value;
                  return (
                    <button
                      key={style.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setReplyStyle(style.value)}
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {selected && (
                        <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{style.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <ul className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
              <li>
                ・1回 ¥{DIRECT_TICKET_PRICE_JPY}（税込・単発・自動更新なし）
              </li>
              <li>・1問1答で、通常2営業日以内にこの画面へ返信します。</li>
              <li>・質問と返信は作成から30日後に自動で物理削除されます。</li>
              <li>
                ・氏名・メールアドレス・電話番号などの個人情報は書かないでください。
              </li>
              <li>
                ・対応できない内容やシステム障害時は返金します（医療・法律等の専門判断は対象外）。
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
                本人に直接聞く（1回 ¥{DIRECT_TICKET_PRICE_JPY}
                ）は現在準備中です。公開情報チャット（たっちゃんBot）と、過去の返信の確認はそのままお使いいただけます。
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
                    : `¥${DIRECT_TICKET_PRICE_JPY} で本人に聞く（単発・自動更新なし）`}
                </span>
              </button>
            )}
          </form>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              届いた返信を見る
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              同じブラウザで送った質問は下に自動で表示されます。別端末から見る場合は確認コードを入力してください。
            </p>
          </div>

          {loadingMine ? (
            <p className="text-xs text-slate-500">読み込み中...</p>
          ) : myTickets.length > 0 ? (
            <div className="space-y-3">
              {myTickets.map((ticket) => (
                <TicketCard key={ticket.id} ticket={ticket} />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              このブラウザから送った質問はまだありません。
            </p>
          )}

          <form
            onSubmit={handleLookupSubmit}
            className="space-y-2.5 border-t border-slate-100 pt-4"
          >
            <label
              htmlFor="direct-lookup-code"
              className="block text-xs font-bold text-slate-800"
            >
              確認コードで探す
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="direct-lookup-code"
                type="text"
                autoComplete="off"
                value={lookupCode}
                onChange={(event) => setLookupCode(event.target.value)}
                placeholder="DT-XXXX-XXXX"
                className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2 font-mono text-sm uppercase text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
              >
                {lookupLoading ? "確認中..." : "確認する"}
              </button>
            </div>
            {lookupError && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {lookupError}
              </p>
            )}
            {lookupResult && (
              <div className="pt-2">
                <TicketCard ticket={lookupResult} />
              </div>
            )}
          </form>
        </section>

        <AppFooter currentRoute="/direct" onNavigate={onNavigate} />
      </div>
    </main>
  );
}
