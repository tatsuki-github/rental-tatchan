import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { findShiftRoleById } from "../../shared/shifts.ts";
import type { ShiftRole } from "../../shared/shifts.ts";
import type { SavedHistoryEntry } from "../history-storage.ts";
import { getShiftTheme } from "../shift-theme.ts";
import { CloseIcon, ShiftRoleIcon, TrashIcon } from "./Icons.tsx";

interface HistoryDrawerProps {
  readonly isOpen: boolean;
  readonly enabled: boolean;
  readonly entries: readonly SavedHistoryEntry[];
  readonly roles: readonly ShiftRole[];
  readonly storageError: string | null;
  readonly onClose: () => void;
  readonly onToggleEnabled: (nextEnabled: boolean) => void;
  readonly onOpenEntry: (entry: SavedHistoryEntry) => void;
  readonly onStartFreshRole?: (roleId: SavedHistoryEntry["roleId"]) => void;
  readonly onRemoveEntry: (id: string) => void;
  readonly onClearAll: () => void;
}

function formatSavedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("ja-JP", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function HistoryDrawer({
  isOpen,
  enabled,
  entries,
  roles,
  storageError,
  onClose,
  onToggleEnabled,
  onOpenEntry,
  onStartFreshRole,
  onRemoveEntry,
  onClearAll,
}: HistoryDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  const announce = (message: string) => {
    setStatusMessage(message);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) {
      setStatusMessage("");
      return;
    }

    if (!dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    }
    closeButtonRef.current?.focus();

    return () => {
      if (dialog.open) {
        if (typeof dialog.close === "function") {
          dialog.close();
        } else {
          dialog.removeAttribute("open");
        }
      }
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (
      event.key === "Escape" &&
      !event.nativeEvent.isComposing &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="history-drawer-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (isOpen) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      onKeyDown={handleKeyDown}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/35 backdrop:backdrop-blur-[1px] print:hidden"
    >
      <div className="flex h-full w-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2
              id="history-drawer-title"
              className="heading-tight text-base font-bold text-slate-900"
            >
              相談履歴（この端末のみ）
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              サーバーや外部には一切送信されません
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="履歴パネルを閉じる"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p
                  id="history-toggle-label"
                  className="text-sm font-bold text-slate-900"
                >
                  新しい回答を端末に保存
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  初期値はオフです。オンにすると「陸上コーチ」「仕組み化担当」の回答のみブラウザ（localStorage）に最新順で最大20件保存します。
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-labelledby="history-toggle-label"
                onClick={() => {
                  const next = !enabled;
                  onToggleEnabled(next);
                  announce(
                    next
                      ? "端末への履歴保存をオンにしました。"
                      : "端末への履歴保存をオフにしました。",
                  );
                }}
                className="inline-flex min-h-11 w-12 shrink-0 cursor-pointer items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                    enabled ? "bg-emerald-700" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                      enabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </span>
              </button>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
              ※
              元の入力オブジェクトは保存しませんが、回答本文に反映されたメモや困りごとは端末内に残ります。「家庭教師」「人生相談」の回答は自動保存されません。共有端末ではオフのままにしてください。
            </p>
            {storageError && (
              <p
                role="alert"
                className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-medium text-rose-800"
              >
                {storageError}
              </p>
            )}
          </section>

          <p aria-live="polite" className="sr-only">
            {statusMessage}
          </p>

          {entries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                保存された履歴はまだありません
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                上のスイッチをオンにした状態で「陸上コーチ」「仕組み化担当」の回答を受け取ると、ここからいつでも見返せます。
              </p>
            </div>
          ) : (
            <ul aria-label="保存済みの相談履歴" className="space-y-2.5">
              {entries.map((entry) => {
                const role = findShiftRoleById(roles, entry.roleId);
                const theme = getShiftTheme(entry.roleId);
                return (
                  <li
                    key={entry.id}
                    className={`rounded-2xl border border-slate-200 border-t-2 ${theme.topBar} bg-white p-3.5 shadow-xs`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${theme.iconBg} ${theme.iconText}`}
                        >
                          <ShiftRoleIcon
                            roleId={entry.roleId}
                            className="h-4 w-4"
                          />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-xs font-semibold ${theme.accentBadgeText}`}
                          >
                            {role?.title ?? entry.roleId}
                          </p>
                          <p className="text-xs tabular-nums text-slate-500">
                            {formatSavedAt(entry.savedAt)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const remaining = Math.max(0, entries.length - 1);
                          onRemoveEntry(entry.id);
                          announce(
                            `履歴を1件削除しました。残り${remaining}件です。`,
                          );
                          closeButtonRef.current?.focus();
                        }}
                        aria-label={`「${entry.title}」を削除`}
                        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-2 break-words text-sm font-semibold leading-snug text-slate-900">
                      {entry.title}
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                      <button
                        type="button"
                        aria-label={`「${entry.title}」をひらいて見返す`}
                        onClick={() => onOpenEntry(entry)}
                        className={`inline-flex min-h-11 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.focusOutline}`}
                      >
                        この回答をひらいて見返す
                      </button>
                      {onStartFreshRole && (
                        <button
                          type="button"
                          aria-label={`${role?.title ?? entry.roleId}で新しく相談する（履歴「${entry.title}」）`}
                          onClick={() => onStartFreshRole(entry.roleId)}
                          className={`inline-flex min-h-11 w-full items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.focusOutline}`}
                        >
                          このシフトで新しく相談する
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {entries.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
            <button
              type="button"
              onClick={() => {
                onClearAll();
                announce("保存済みの履歴をすべて削除しました。");
                closeButtonRef.current?.focus();
              }}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
            >
              <TrashIcon className="h-3.5 w-3.5" />
              <span>履歴をすべて削除</span>
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
