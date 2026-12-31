import { type FormEvent, useRef, useState } from "react";
import {
  DIRECT_REQUEST_KINDS,
  DIRECT_REQUEST_MENUS,
  type DirectRequestKind,
  type DirectRequestPrefill,
  MAX_DIRECT_REQUEST_EMAIL_LENGTH,
  MAX_DIRECT_REQUEST_MESSAGE_LENGTH,
  MAX_DIRECT_REQUEST_NAME_LENGTH,
  MAX_DIRECT_REQUEST_SUMMARY_LENGTH,
  MIN_DIRECT_REQUEST_MESSAGE_LENGTH,
  PREFERRED_CONTACT_FORMATS,
  type PreferredContactFormat,
  isValidReplyEmail,
  shouldFlagDirectRequestDistress,
} from "../../shared/direct-request.ts";
import { LEGAL_META } from "../../shared/legal.ts";
import { HIGH_DISTRESS_SAFETY_NOTICE } from "../../shared/life-counselor.ts";
import { SHIFT_ROLES, type ShiftRoleId } from "../../shared/shifts.ts";
import type { AppRoute } from "../router.ts";
import { AppFooter } from "./AppFooter.tsx";
import { ArrowLeftIcon, CheckIcon, MailIcon } from "./Icons.tsx";

interface DirectRequestViewProps {
  readonly prefill: DirectRequestPrefill | null;
  readonly onClearPrefill: () => void;
  readonly onRequestSubmitted?: (roleId: ShiftRoleId | null) => void;
  readonly onNavigate: (route: AppRoute) => void;
}

type SubmitState =
  | { readonly kind: "idle" }
  | { readonly kind: "submitting" }
  | {
      readonly kind: "success";
      readonly referenceId: string;
      readonly duplicate: boolean;
      readonly highDistress: boolean;
    }
  | {
      readonly kind: "error";
      readonly messages: readonly string[];
      readonly unavailable: boolean;
    };

function createRequestUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  // Fallback RFC 4122 v4 pattern for older test environments.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const r = Math.floor(Math.random() * 16);
    const v = char === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function DirectRequestView({
  prefill,
  onClearPrefill,
  onRequestSubmitted,
  onNavigate,
}: DirectRequestViewProps) {
  const [name, setName] = useState("");
  const [replyEmail, setReplyEmail] = useState("");
  const [roleId, setRoleId] = useState<ShiftRoleId | null>(
    prefill?.roleId ?? null,
  );
  const [kind, setKind] = useState<DirectRequestKind>(
    prefill?.kind ?? "general",
  );
  const [preferredFormat, setPreferredFormat] =
    useState<PreferredContactFormat>("email_async");
  const [summary, setSummary] = useState(prefill?.summary ?? "");
  const [showSummary, setShowSummary] = useState(
    Boolean(prefill?.summary && prefill.summary.length > 0),
  );
  const [message, setMessage] = useState("");
  const lastAutoStarterRef = useRef<string | null>(null);
  const [website, setWebsite] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    createRequestUuid(),
  );
  const [submitState, setSubmitState] = useState<SubmitState>({ kind: "idle" });

  const highDistress = shouldFlagDirectRequestDistress({
    roleId,
    kind,
    summary,
    message,
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitState.kind === "submitting") {
      return;
    }

    const clientErrors: string[] = [];
    if (name.trim().length === 0) {
      clientErrors.push("お名前を入力してください。");
    }
    if (!isValidReplyEmail(replyEmail.trim())) {
      clientErrors.push("有効な返信用メールアドレスを入力してください。");
    }
    if (message.trim().length < MIN_DIRECT_REQUEST_MESSAGE_LENGTH) {
      clientErrors.push(
        `相談内容は${MIN_DIRECT_REQUEST_MESSAGE_LENGTH}文字以上で入力してください。`,
      );
    }
    if (clientErrors.length > 0) {
      setSubmitState({
        kind: "error",
        messages: clientErrors,
        unavailable: false,
      });
      return;
    }

    setSubmitState({ kind: "submitting" });
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          replyEmail: replyEmail.trim(),
          roleId,
          kind,
          preferredFormat,
          summary: summary.trim(),
          message: message.trim(),
          idempotencyKey,
          website,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        readonly accepted?: boolean;
        readonly duplicate?: boolean;
        readonly referenceId?: string;
        readonly highDistress?: boolean;
        readonly error?: {
          readonly code?: string;
          readonly message?: string;
          readonly details?: readonly string[];
        };
      } | null;

      if (!response.ok || !data?.accepted) {
        const details =
          Array.isArray(data?.error?.details) && data.error.details.length > 0
            ? data.error.details
            : [
                data?.error?.message ??
                  "送信に失敗しました。時間をおいてもう一度お試しください。",
              ];
        // Only rotate idempotencyKey when server explicitly reports a failed delivery.
        if (
          response.status === 502 &&
          data?.error?.code === "EMAIL_DELIVERY_FAILED"
        ) {
          setIdempotencyKey(createRequestUuid());
        }
        setSubmitState({
          kind: "error",
          messages: details,
          unavailable: response.status === 503 || response.status === 502,
        });
        return;
      }

      setSubmitState({
        kind: "success",
        referenceId: data.referenceId ?? "受付済み",
        duplicate: data.duplicate === true,
        highDistress: data.highDistress === true || highDistress,
      });
      if (data.duplicate !== true) {
        onRequestSubmitted?.(roleId);
      }
      setShowSummary(false);
      onClearPrefill();
    } catch {
      // Keep idempotencyKey across ambiguous network failures so retries safely deduplicate.
      setSubmitState({
        kind: "error",
        messages: [
          "通信に失敗しました。専用メールアドレスからも直接ご連絡いただけます。",
        ],
        unavailable: true,
      });
    }
  };

  return (
    <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-2xl space-y-5">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>チャットに戻る</span>
        </button>

        <section className="surface-card rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <MailIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="heading-tight text-lg font-bold text-slate-900 sm:text-xl">
                たっちゃん本人に直接依頼する
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                専用のお問い合わせ窓口へ直接届きます。このフォームの送信時点では課金は発生しません。内容を確認のうえ、通常
                2 営業日以内に返信します。
              </p>
            </div>
          </div>

          {highDistress && (
            <aside
              aria-label="相談窓口と注意事項"
              className="mt-4 whitespace-pre-line rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 sm:text-sm"
            >
              {HIGH_DISTRESS_SAFETY_NOTICE}
            </aside>
          )}

          {submitState.kind === "success" ? (
            <div className="mt-5 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="flex items-center gap-2 text-emerald-900">
                <CheckIcon className="h-5 w-5 shrink-0" />
                <h3 className="text-base font-bold">
                  {submitState.duplicate
                    ? "この依頼はすでに受付済みです"
                    : "ご依頼を受け付けました"}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-slate-800">
                受付番号:{" "}
                <span className="font-mono font-bold tabular-nums">
                  {submitState.referenceId}
                </span>
              </p>
              <p className="text-xs leading-relaxed text-slate-700">
                専用お問い合わせ窓口（{LEGAL_META.contactEmail}
                ）へ送信しました。通常 2
                営業日以内にご入力のメールアドレス宛に返信します（迷惑メールフォルダもあわせてご確認ください）。
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate("/")}
                  className="inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  チャットに戻る
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessage("");
                    setSummary("");
                    setIdempotencyKey(createRequestUuid());
                    setSubmitState({ kind: "idle" });
                  }}
                  className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  別の依頼を送る
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                void handleSubmit(event);
              }}
              noValidate
              className="mt-5 space-y-4"
            >
              {/* Hidden honeypot field for bot filtering */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="dr-website">Website</label>
                <input
                  id="dr-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                />
              </div>

              <fieldset className="min-w-0 space-y-2">
                <legend className="text-xs font-bold text-slate-800">
                  代表的な依頼メニュー（選ぶと下の項目に反映）
                </legend>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {DIRECT_REQUEST_MENUS.map((menu) => {
                    const selected =
                      roleId === menu.roleId && kind === menu.kind;
                    return (
                      <button
                        key={menu.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setRoleId(menu.roleId);
                          setKind(menu.kind);
                          if (
                            message.trim().length === 0 ||
                            message === lastAutoStarterRef.current
                          ) {
                            setMessage(menu.starterMessage);
                            lastAutoStarterRef.current = menu.starterMessage;
                          }
                        }}
                        className={`flex h-full min-h-11 flex-col rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                          selected
                            ? "border-emerald-500 bg-emerald-50/70"
                            : "border-slate-200 bg-slate-50/60 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-xs font-bold text-slate-900">
                          {menu.title}
                        </span>
                        <span className="mt-1 flex-1 text-[11px] leading-relaxed text-slate-600">
                          {menu.description}
                        </span>
                        <span className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                          {menu.exampleCase}
                        </span>
                        <span className="mt-2 inline-block text-[11px] font-semibold text-emerald-800">
                          {menu.estimateNote}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-800">
                    お名前（ニックネーム可）{" "}
                    <span className="text-rose-700">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={MAX_DIRECT_REQUEST_NAME_LENGTH}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="例: たなか"
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-800">
                    返信用メールアドレス{" "}
                    <span className="text-rose-700">*</span>
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={MAX_DIRECT_REQUEST_EMAIL_LENGTH}
                    value={replyEmail}
                    onChange={(event) => setReplyEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-800">
                    ご依頼の種別 <span className="text-rose-700">*</span>
                  </span>
                  <select
                    value={kind}
                    onChange={(event) =>
                      setKind(event.target.value as DirectRequestKind)
                    }
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  >
                    {DIRECT_REQUEST_KINDS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-800">
                    関連シフト（任意）
                  </span>
                  <select
                    value={roleId ?? ""}
                    onChange={(event) =>
                      setRoleId(
                        event.target.value === ""
                          ? null
                          : (event.target.value as ShiftRoleId),
                      )
                    }
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  >
                    <option value="">指定なし</option>
                    {SHIFT_ROLES.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-800">
                  希望するやり取り形式
                </span>
                <select
                  value={preferredFormat}
                  onChange={(event) =>
                    setPreferredFormat(
                      event.target.value as PreferredContactFormat,
                    )
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                >
                  {PREFERRED_CONTACT_FORMATS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              {showSummary && (
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="dr-summary"
                      className="text-xs font-bold text-slate-700"
                    >
                      チャットから引き継いだ相談メモ（編集・削除できます）
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSummary("");
                        setShowSummary(false);
                        onClearPrefill();
                      }}
                      className="min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-600 underline hover:text-slate-900"
                    >
                      クリア
                    </button>
                  </div>
                  <textarea
                    id="dr-summary"
                    rows={5}
                    maxLength={MAX_DIRECT_REQUEST_SUMMARY_LENGTH}
                    value={summary}
                    onChange={(event) => setSummary(event.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-800">
                  相談・依頼内容（{MIN_DIRECT_REQUEST_MESSAGE_LENGTH}〜
                  {MAX_DIRECT_REQUEST_MESSAGE_LENGTH}文字）{" "}
                  <span className="text-rose-700">*</span>
                </span>
                <textarea
                  required
                  rows={5}
                  maxLength={MAX_DIRECT_REQUEST_MESSAGE_LENGTH}
                  value={message}
                  onChange={(event) => {
                    lastAutoStarterRef.current = null;
                    setMessage(event.target.value);
                  }}
                  placeholder="どんなことを一緒に進めたいか・困っている点・希望時期などを自由にお書きください。"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </label>

              <p className="text-xs leading-relaxed text-slate-600">
                送信内容・メールアドレスは返信対応のために専用窓口（
                {LEGAL_META.contactEmail}
                ）へメール送信され、本サービスのデータベースや記録には保存されません。
              </p>

              {submitState.kind === "error" && (
                <div
                  role="alert"
                  className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-900"
                >
                  <ul className="list-disc space-y-1 pl-4">
                    {submitState.messages.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                  {submitState.unavailable && (
                    <p>
                      <a
                        href={`mailto:${LEGAL_META.contactEmail}?subject=${encodeURIComponent("【レンタルたっちゃん】直接依頼")}`}
                        className="font-semibold underline"
                      >
                        {LEGAL_META.contactEmail} へメールアプリで送る
                      </a>
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitState.kind === "submitting"}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:w-auto"
              >
                <MailIcon className="h-4 w-4" />
                <span>
                  {submitState.kind === "submitting"
                    ? "送信中..."
                    : "専用窓口へ送信する"}
                </span>
              </button>
            </form>
          )}
        </section>

        <AppFooter currentRoute="/request" onNavigate={onNavigate} />
      </div>
    </main>
  );
}
