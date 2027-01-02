import { type FormEvent, useState } from "react";
import {
  DIRECT_TICKET_REPLY_STYLE_LABELS,
  DIRECT_TICKET_STATUS_LABELS,
  type DirectTicketAdminDto,
  MAX_TICKET_REPLY_LENGTH,
} from "../../shared/direct-ticket.ts";
import type { AppRoute } from "../router.ts";
import { ArrowLeftIcon } from "./Icons.tsx";

interface AdminTicketsViewProps {
  readonly onNavigate: (route: AppRoute) => void;
}

function formatDateTimeJa(iso: string | null): string {
  if (!iso) {
    return "";
  }
  try {
    return new Date(iso).toLocaleString("ja-JP", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function AdminTicketsView({ onNavigate }: AdminTicketsViewProps) {
  // Keep admin secret strictly in React memory — never persist to localStorage/sessionStorage.
  const [secretInput, setSecretInput] = useState("");
  const [activeSecret, setActiveSecret] = useState<string | null>(null);
  const [tickets, setTickets] = useState<readonly DirectTicketAdminDto[]>([]);
  const [draftReplies, setDraftReplies] = useState<
    Readonly<Record<string, string>>
  >({});
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const fetchTickets = async (secret: string) => {
    setLoading(true);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const res = await fetch("/api/admin/direct-tickets", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${secret}` },
      });
      const raw = (await res.json().catch(() => null)) as {
        readonly tickets?: readonly DirectTicketAdminDto[];
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok) {
        setActiveSecret(null);
        setTickets([]);
        setErrorMessage(raw?.error?.message ?? "認証に失敗しました。");
        return;
      }
      const list = Array.isArray(raw?.tickets) ? raw.tickets : [];
      setActiveSecret(secret);
      setTickets(list);
      setSecretInput("");
    } catch {
      setErrorMessage("通信に失敗しました。");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = secretInput.trim();
    if (!trimmed) {
      setErrorMessage("管理者パスコードを入力してください。");
      return;
    }
    void fetchTickets(trimmed);
  };

  const handleLock = () => {
    setActiveSecret(null);
    setSecretInput("");
    setTickets([]);
    setDraftReplies({});
    setErrorMessage(null);
    setNoticeMessage(null);
  };

  const handleSaveReply = async (ticketId: string) => {
    if (!activeSecret) {
      return;
    }
    const text = (draftReplies[ticketId] ?? "").trim();
    if (!text) {
      setErrorMessage("返信文を入力してください。");
      return;
    }
    setSavingId(ticketId);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const res = await fetch(
        `/api/admin/direct-tickets/${encodeURIComponent(ticketId)}/reply`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${activeSecret}`,
          },
          body: JSON.stringify({ replyText: text }),
        },
      );
      const raw = (await res.json().catch(() => null)) as {
        readonly ticket?: DirectTicketAdminDto;
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok || !raw?.ticket) {
        setErrorMessage(raw?.error?.message ?? "返信の保存に失敗しました。");
        return;
      }
      const updatedTicket = raw.ticket;
      setTickets((prev) =>
        prev.map((item) => (item.id === ticketId ? updatedTicket : item)),
      );
      setDraftReplies((prev) => {
        const next = { ...prev };
        delete next[ticketId];
        return next;
      });
      setNoticeMessage("返信を保存しました。");
    } catch {
      setErrorMessage("通信に失敗しました。");
    } finally {
      setSavingId(null);
    }
  };

  const sortedTickets = [...tickets].sort((a, b) => {
    const rank = (s: DirectTicketAdminDto["status"]) =>
      s === "open" ? 0 : s === "replied" ? 1 : s === "pending_payment" ? 2 : 3;
    const diff = rank(a.status) - rank(b.status);
    if (diff !== 0) {
      return diff;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>チャットに戻る</span>
          </button>

          {activeSecret && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void fetchTickets(activeSecret);
                }}
                disabled={loading}
                className="inline-flex min-h-10 items-center rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                更新
              </button>
              <button
                type="button"
                onClick={handleLock}
                className="inline-flex min-h-10 items-center rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                ロック
              </button>
            </div>
          )}
        </div>

        <header className="space-y-1">
          <h2 className="heading-tight text-xl font-bold text-slate-900">
            本人に直接聞く（管理画面）
          </h2>
          <p className="text-xs text-slate-600">
            パスコードはこのタブのメモリ内のみに保持され、ブラウザには保存されません。
          </p>
        </header>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {errorMessage}
          </p>
        )}
        {noticeMessage && (
          <p
            aria-live="polite"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
          >
            {noticeMessage}
          </p>
        )}

        {!activeSecret ? (
          <form
            onSubmit={handleLogin}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <label
              htmlFor="admin-secret-input"
              className="block text-sm font-bold text-slate-900"
            >
              管理者パスコード（ADMIN_SECRET）
            </label>
            <input
              id="admin-secret-input"
              type="password"
              autoComplete="off"
              value={secretInput}
              onChange={(event) => setSecretInput(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {loading ? "確認中..." : "一覧を表示"}
            </button>
          </form>
        ) : sortedTickets.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
            現在表示できる質問はありません。
          </p>
        ) : (
          <div className="space-y-4">
            {sortedTickets.map((ticket) => {
              const draft = draftReplies[ticket.id] ?? ticket.replyText ?? "";
              const canReply =
                ticket.status === "open" || ticket.status === "replied";
              return (
                <article
                  key={ticket.id}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          ticket.status === "open"
                            ? "bg-sky-100 text-sky-900"
                            : ticket.status === "replied"
                              ? "bg-emerald-100 text-emerald-900"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {DIRECT_TICKET_STATUS_LABELS[ticket.status]}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
                        {DIRECT_TICKET_REPLY_STYLE_LABELS[ticket.replyStyle]}
                      </span>
                    </div>
                    <span className="text-slate-500">
                      {formatDateTimeJa(ticket.paidAt ?? ticket.createdAt)}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-900">
                    {ticket.questionText}
                  </p>

                  {canReply && (
                    <div className="space-y-2">
                      <label
                        htmlFor={`reply-${ticket.id}`}
                        className="block text-xs font-bold text-slate-700"
                      >
                        返信文（最大 {MAX_TICKET_REPLY_LENGTH}文字）
                      </label>
                      <textarea
                        id={`reply-${ticket.id}`}
                        rows={4}
                        maxLength={MAX_TICKET_REPLY_LENGTH}
                        value={draft}
                        onChange={(event) => {
                          const value = event.target.value;
                          setDraftReplies((prev) => ({
                            ...prev,
                            [ticket.id]: value,
                          }));
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                      <button
                        type="button"
                        disabled={savingId === ticket.id}
                        onClick={() => {
                          void handleSaveReply(ticket.id);
                        }}
                        className="inline-flex min-h-10 items-center rounded-full bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        {savingId === ticket.id ? "保存中..." : "返信を保存"}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
