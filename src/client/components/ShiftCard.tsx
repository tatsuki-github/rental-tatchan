import type { ShiftRole, ShiftRoleId } from "../../shared/shifts.ts";

interface ShiftCardProps {
  readonly role: ShiftRole;
  readonly isSelected: boolean;
  readonly onSelect: (roleId: ShiftRoleId) => void;
}

export function ShiftCard({ role, isSelected, onSelect }: ShiftCardProps) {
  const isAvailable = role.status === "available";

  return (
    <article
      className={`flex h-full flex-col rounded-2xl border bg-white p-6 shadow-xs transition-colors ${
        isSelected
          ? "border-emerald-700 ring-2 ring-emerald-700/20"
          : "border-stone-200 hover:border-stone-300"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-stone-500">
            {role.department}
          </p>
          <h2 className="mt-1 text-lg font-bold text-stone-900">
            {role.title}
          </h2>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            isAvailable
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          {isAvailable ? "出勤可能" : "準備中"}
        </span>
      </div>

      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-stone-600">
        {role.summary}
      </p>

      <ul className="mt-4 space-y-2 text-sm text-stone-700">
        {role.highlights.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600"
            />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">
        <p className="mb-3 text-xs font-medium text-stone-500">
          想定プラン: {role.pricingHint}
        </p>
        <button
          type="button"
          aria-pressed={isSelected}
          onClick={() => onSelect(role.id)}
          className={`inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
            isAvailable
              ? "bg-emerald-700 text-white hover:bg-emerald-800"
              : "border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100"
          }`}
        >
          {isSelected
            ? "選択中（詳細を表示中）"
            : isAvailable
              ? "このたっちゃんを雇う"
              : "準備中・詳細を見る"}
        </button>
      </div>
    </article>
  );
}
