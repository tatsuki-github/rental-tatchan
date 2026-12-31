import { type KeyboardEvent, useEffect, useRef } from "react";
import { SHIFT_USER_MEMORY_POLICY } from "../../shared/knowledge-context.ts";
import {
  OWNER_MEMORY_CONTEXT_VERSION,
  OWNER_MEMORY_SEED,
  deriveCoreValuesFromMemory,
  deriveRoleContextFromMemory,
} from "../../shared/owner-memory.ts";
import type { ShiftRole } from "../../shared/shifts.ts";
import { TATCHAN_PERSONA } from "../../shared/tatchan-persona.ts";
import type { AppRoute } from "../router.ts";
import { getShiftTheme } from "../shift-theme.ts";
import { CloseIcon, ShiftRoleIcon } from "./Icons.tsx";
import { TatchanAvatar } from "./TatchanAvatar.tsx";

interface TatchanGuideModalProps {
  readonly isOpen: boolean;
  readonly roles: readonly ShiftRole[];
  readonly onClose: () => void;
  readonly onNavigate?: (route: AppRoute) => void;
}

export function TatchanGuideModal({
  isOpen,
  roles,
  onClose,
  onNavigate,
}: TatchanGuideModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) {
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

  const coreValues = deriveCoreValuesFromMemory(OWNER_MEMORY_SEED);
  const excludedHistoryTitles = roles
    .filter((role) => SHIFT_USER_MEMORY_POLICY[role.id] === "disabled")
    .map((role) => `「${role.title}」`)
    .join("");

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
      aria-labelledby="tatchan-guide-title"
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
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-lg border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/35 backdrop:backdrop-blur-[1px] print:hidden"
    >
      <div className="flex h-full w-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <TatchanAvatar roleId={null} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="tatchan-guide-title"
                  className="heading-tight text-base font-bold text-slate-900"
                >
                  たっちゃんのトリセツ
                </h2>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-900">
                  基準 {OWNER_MEMORY_CONTEXT_VERSION}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-600">
                公開中の考え方・守るルール・データの扱い
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="トリセツを閉じる"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">
              あらかじめお伝えしておくこと
            </h3>
            <ul className="space-y-2 rounded-2xl border border-slate-200/90 bg-slate-50/90 p-3.5 text-xs leading-relaxed text-slate-800 sm:text-sm">
              {TATCHAN_PERSONA.honestCommitments.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500"
                  />
                  <span className="min-w-0 break-words">{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">
              共通で大事にしている価値観
            </h3>
            <ul className="space-y-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 text-xs leading-relaxed text-slate-800 sm:text-sm">
              {coreValues.map((value) => (
                <li key={value} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-700"
                  />
                  <span className="min-w-0 break-words">{value}</span>
                </li>
              ))}
            </ul>
          </section>

          {roles.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                役割ごとの考え方（公開中）
              </h3>
              <div className="space-y-2">
                {roles.map((role) => {
                  const theme = getShiftTheme(role.id);
                  const items = deriveRoleContextFromMemory(
                    role.id,
                    OWNER_MEMORY_SEED,
                  );
                  const historyAllowed =
                    SHIFT_USER_MEMORY_POLICY[role.id] === "opt_in";
                  return (
                    <details
                      key={role.id}
                      className={`group rounded-2xl border border-slate-200 border-t-2 ${theme.topBar} bg-white`}
                    >
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 [&::-webkit-details-marker]:hidden">
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${theme.iconBg} ${theme.iconText}`}
                          >
                            <ShiftRoleIcon
                              roleId={role.id}
                              className="h-4 w-4"
                            />
                          </span>
                          <span className="truncate">{role.title}</span>
                        </span>
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
                          {items.length}件
                        </span>
                      </summary>
                      <div className="space-y-2 border-t border-slate-100 px-3.5 py-3">
                        <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                          {items.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <span
                                aria-hidden="true"
                                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${theme.avatarBg}`}
                              />
                              <span className="min-w-0 break-words">
                                {item}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className="pt-1 text-[11px] text-slate-500">
                          履歴の保存（最初はオフ）:{" "}
                          {historyAllowed ? "オン時のみ対象" : "保存しません"}
                        </p>
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          )}

          <details className="group rounded-2xl border border-amber-200 bg-amber-50/70">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-amber-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 [&::-webkit-details-marker]:hidden sm:text-sm">
              <span>AIへの細かなトーン・安全ルール（詳細）</span>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                {TATCHAN_PERSONA.forbiddenTonePatterns.length + 1}件
              </span>
            </summary>
            <ul className="space-y-1.5 border-t border-amber-200/70 p-3.5 text-xs leading-relaxed text-amber-950">
              {TATCHAN_PERSONA.forbiddenTonePatterns.map((pattern) => (
                <li key={pattern} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-700"
                  />
                  <span className="min-w-0 break-words">{pattern}</span>
                </li>
              ))}
              <li className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-700"
                />
                <span className="min-w-0 break-words">
                  医療・心理診断・法律・金融などの専門助言は行わず、強い消耗時は休養と専門窓口を最優先で案内します。
                </span>
              </li>
            </ul>
          </details>

          <section className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
            <h3 className="text-sm font-bold text-slate-900">
              データと仕組みの透明性
            </h3>
            <p>
              AI で回答するときは、選んだ内容や入力した文章を外部の AI（Google
              Gemini）へ送ります。使えないときや不具合時は、無料で動く基本パターンへ自動で切り替わります。
            </p>
            <p>
              お支払いは
              Stripe、直接依頼のメール送信は外部メール送信サービス（Cloudflare
              Email
              Service）を使います。カード番号・メールアドレス・相談内容は、このサービスのデータベース（Cloudflare
              D1）や記録には残しません。
            </p>
            <p>
              利用状況やご感想の集計には、個人情報や自由に入力した文章は含めません。相談履歴の保存（お使いのブラウザ内）は最初はオフ
              {excludedHistoryTitles
                ? `で、${excludedHistoryTitles}は自動保存の対象外です。`
                : "です。"}
            </p>
            {onNavigate && (
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate("/pricing");
                  }}
                  className="inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  料金プランを見る
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate("/request");
                  }}
                  className="inline-flex min-h-11 items-center rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  本人に直接依頼する
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate("/tip");
                  }}
                  className="inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  応援する（投げ銭）
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </dialog>
  );
}
