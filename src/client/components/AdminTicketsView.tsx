import { type FormEvent, useCallback, useState } from "react";
import {
  DIRECT_TICKET_REPLY_STYLE_LABELS,
  DIRECT_TICKET_STATUS_LABELS,
  DIRECT_TICKET_TOPIC_LABELS,
  type DirectTicketAdminDto,
  MAX_TICKET_REPLY_LENGTH,
} from "../../shared/direct-ticket.ts";
import type { AppRoute } from "../router.ts";
import { ArrowLeftIcon } from "./Icons.tsx";

interface AdminTicketsViewProps {
  readonly onNavigate: (route: AppRoute) => void;
}

function formatDateTimeJa(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ja-JP", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminTicketsView({ onNavigate }: AdminTicketsViewProps) {
  // Secret stays strictly in memory (never written to localStorage/sessionStorage).
  const [adminSecret, setAdminSecret] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [tickets, setTickets] = useState<readonly DirectTicketAdminDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchTickets = useCallback(async (secret: string) => {
    setLoading(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/admin/direct-tickets", {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
      });
      const raw = (await res.json().catch(() => null)) as {
        readonly tickets?: readonly DirectTicketAdminDto[];
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok) {
        setError(raw?.error?.message ?? "認証に失敗しました。");
        setUnlocked(false);
        return;
      }
      const list = Array.isArray(raw?.tickets) ? raw.tickets : [];
      setTickets(list);
      setDraftReplies((prev) => {
        const next = { ...prev };
        for (const item of list) {
          if (next[item.id] === undefined && item.replyText) {
            next[item.id] = item.replyText;
          }
        }
        return next;
      });
      setUnlocked(true);
    } catch {
      setError("通信に失敗しました。");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleUnlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = adminSecret.trim();
    if (!trimmed) {
      setError("管理キーを入力してください。");
      return;
    }
    void fetchTickets(trimmed);
  };

  const handleReplySubmit = async (ticketId: string) => {
    const replyText = (draftReplies[ticketId] ?? "").trim();
    if (!replyText) {
      setError("返信文を入力してください。");
      return;
    }
    setSavingId(ticketId);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/admin/direct-tickets/${encodeURIComponent(ticketId)}/reply`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminSecret.trim()}`,
          },
          body: JSON.stringify({ replyText }),
        },
      );
      const raw = (await res.json().catch(() => null)) as {
        readonly ticket?: DirectTicketAdminDto;
        readonly error?: { readonly message?: string };
      } | null;
      if (!res.ok || !raw?.ticket) {
        setError(raw?.error?.message ?? "返信の保存に失敗しました。");
        return;
      }
      const updated = raw.ticket;
      setTickets((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setStatusMessage("返信を保存しました。ユーザー画面へ即時反映されます。");
    } catch {
      setError("通信に失敗しました。");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-3xl space-y-5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>チャットに戻る</span>
          </button>
          {unlocked && (
            <button
              type="button"
              onClick={() => {
                setAdminSecret("");
                setUnlocked(false);
                setTickets([]);
                setDraftReplies({});
                setStatusMessage(null);
              }}
              className="inline-flex min-h-10 items-center rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ロックする
            </button>
          )}
        </div>

        <header className="space-y-1">
          <h2 className="heading-tight text-xl font-bold text-slate-900">
            直接相談 管理画面（オーナー専用）
          </h2>
          <p className="text-xs text-slate-600">
            管理キーはブラウザに保存されません。未返信の相談が優先表示されます。
          </p>
        </header>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {error}
          </p>
        )}

        {statusMessage && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            {statusMessage}
          </p>
        )}

        {!unlocked ? (
          <form
            onSubmit={handleUnlock}
            className="surface-card space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-800">
                ADMIN_SECRET
              </span>
              <input
                type="password"
                autoComplete="off"
                value={adminSecret}
                onChange={(event) => setAdminSecret(event.target.value)}
                placeholder="32文字以上の管理キー"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {loading ? "読み込み中..." : "一覧を開く"}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
              <span>全 {tickets.length} 件</span>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  void fetchTickets(adminSecret.trim());
                }}
                className="min-h-9 rounded-full border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50"
              >
                {loading ? "更新中..." : "再読み込み"}
              </button>
            </div>

            {tickets.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
                現在、受付済みの相談はありません。
              </p>
            ) : (
              tickets.map((ticket) => (
                <article
                  key={ticket.id}
                  className="surface-card space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                          ticket.status === "open"
                            ? "border-sky-300 bg-sky-50 text-sky-900"
                            : "border-emerald-200 bg-emerald-50 text-emerald-900"
                        }`}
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
                      受付:{" "}
                      {formatDateTimeJa(ticket.paidAt ?? ticket.createdAt)}
                      ・期限: {formatDateTimeJa(ticket.expiresAt)}
                    </span>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 whitespace-pre-wrap break-words">
                    {ticket.questionText}
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor={`admin-reply-${ticket.id}`}
                      className="text-xs font-bold text-slate-800"
                    >
                      返信文（最大 {MAX_TICKET_REPLY_LENGTH} 文字）
                    </label>
                    <textarea
                      id={`admin-reply-${ticket.id}`}
                      rows={4}
                      maxLength={MAX_TICKET_REPLY_LENGTH}
                      value={draftReplies[ticket.id] ?? ""}
                      onChange={(event) => {
                        const value = event.target.value;
                        setDraftReplies((prev) => ({
                          ...prev,
                          [ticket.id]: value,
                        }));
                      }}
                      placeholder="たっちゃん本人として1問1答の返信を入力"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                    <button
                      type="button"
                      disabled={savingId === ticket.id}
                      onClick={() => {
                        void handleReplySubmit(ticket.id);
                      }}
                      className="inline-flex min-h-10 items-center rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      {savingId === ticket.id
                        ? "保存中..."
                        : ticket.status === "replied"
                          ? "返信を更新する"
                          : "返信を保存する"}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </div>
    </main>
  );
}
