import {
  type ShiftRole,
  type ShiftRoleId,
  getShiftQuickMeta,
} from "../../shared/shifts.ts";
import { getShiftTheme } from "../shift-theme.ts";
import {
  ArrowRightIcon,
  BookOpenIcon,
  MailIcon,
  ShiftRoleIcon,
} from "./Icons.tsx";
import { TatchanAvatar } from "./TatchanAvatar.tsx";

interface WelcomeShiftGridProps {
  readonly roles: readonly ShiftRole[];
  readonly onSelectRole: (roleId: ShiftRoleId, title: string) => void;
  readonly onOpenGuide?: (trigger: HTMLButtonElement) => void;
  readonly onOpenDirectChat?: () => void;
  readonly onPreviewSample?: () => void;
}

export function WelcomeShiftGrid({
  roles,
  onSelectRole,
  onOpenGuide,
  onOpenDirectChat,
  onPreviewSample,
}: WelcomeShiftGridProps) {
  if (roles.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="選べるたっちゃん一覧"
      className="message-enter space-y-4 sm:space-y-5"
    >
      <div className="flex items-start gap-3.5 px-0.5 sm:items-center sm:gap-4">
        <TatchanAvatar roleId={null} size="lg" />
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-emerald-800">
            {roles.length}つのシフトから選べます
          </p>
          <h2 className="heading-tight text-lg font-bold leading-snug text-slate-900 sm:text-xl">
            必要なときだけ、たっちゃんを少し借りてみませんか。
          </h2>
          <p className="max-w-[65ch] text-sm leading-relaxed text-slate-600">
            役割を選ぶと、タップ中心で整理できます。長い入力はほとんど要りません。
          </p>
          {(onOpenGuide || onPreviewSample) && (
            <div className="flex flex-wrap gap-2">
              {onPreviewSample && (
                <button
                  type="button"
                  onClick={() => onPreviewSample()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <span>サンプルを1つ見る</span>
                  <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                </button>
              )}
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={(event) => onOpenGuide(event.currentTarget)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <BookOpenIcon className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span>たっちゃんのトリセツを見る</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5">
        {roles.map((role) => {
          const isAvailable = role.status === "available";
          const theme = getShiftTheme(role.id);
          const badgeLabel = isAvailable ? "出勤可能" : "準備中";
          const quickMeta = getShiftQuickMeta(role.id);

          return (
            <article
              key={role.id}
              className={`surface-card surface-card-hover group relative flex h-full flex-col rounded-2xl border border-slate-200/90 border-t-2 bg-white p-4 last:odd:sm:col-span-2 has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-2 motion-safe:active:scale-[0.99] ${
                isAvailable
                  ? `${theme.topBar} ${theme.hoverTopBar} ${theme.accentHoverBorder} ${theme.cardFocusOutline}`
                  : "border-t-amber-500 hover:border-amber-300 hover:border-t-amber-500 has-[button:focus-visible]:outline-amber-700"
              }`}
            >
              <div className="flex w-full items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isAvailable
                        ? `${theme.iconBg} ${theme.iconText}`
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    <ShiftRoleIcon roleId={role.id} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-medium text-slate-600">
                      {role.department}
                    </span>
                    <h3 className="mt-0.5 break-words text-sm font-bold text-slate-900 sm:text-base">
                      <button
                        type="button"
                        onClick={() => onSelectRole(role.id, role.title)}
                        className="min-h-6 text-left outline-none after:absolute after:inset-0 after:rounded-2xl"
                      >
                        {role.title}
                        <span className="sr-only">（{badgeLabel}）</span>
                      </button>
                    </h3>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${
                    isAvailable
                      ? `${theme.accentBadgeBorder} ${theme.iconBg} ${theme.accentBadgeText}`
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  {badgeLabel}
                </span>
              </div>

              <p className="mt-3 line-clamp-2 break-words text-xs leading-relaxed text-slate-600 sm:text-sm">
                {role.summary}
              </p>

              <ul className="mt-3 space-y-1 text-xs text-slate-700">
                {role.highlights.slice(0, 2).map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        isAvailable ? theme.avatarBg : "bg-amber-600"
                      }`}
                    />
                    <span className="min-w-0 break-words leading-snug">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto flex w-full items-center justify-between gap-2 pt-3.5 text-xs font-semibold">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className={
                      isAvailable ? theme.accentText : "text-amber-900"
                    }
                  >
                    {isAvailable ? "この役割で相談する" : "予定内容を見る"}
                  </span>
                  {isAvailable && (
                    <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
                      {quickMeta.durationLabel}・最短
                      {quickMeta.quickQuestionCount}問〜
                    </span>
                  )}
                </div>
                <ArrowRightIcon
                  className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none ${
                    isAvailable ? theme.iconText : "text-amber-800"
                  }`}
                />
              </div>
            </article>
          );
        })}
      </div>

      {onOpenDirectChat && (
        <button
          type="button"
          onClick={onOpenDirectChat}
          className="surface-card surface-card-hover flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-left transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-xs">
              <MailIcon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-slate-900">
                たっちゃん本人に直接相談（1回 ¥100）
              </span>
              <span className="block text-xs text-slate-600">
                メール不要・1問1答でアプリ内に返信が届きます
              </span>
            </span>
          </span>
          <ArrowRightIcon className="h-4 w-4 shrink-0 text-emerald-700" />
        </button>
      )}
    </section>
  );
}
