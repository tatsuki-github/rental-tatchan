import { useState } from "react";
import {
  SHIFT_ROLES,
  type ShiftFilter,
  type ShiftRole,
  type ShiftRoleId,
  countShiftsByStatus,
  filterShiftRoles,
  findShiftRoleById,
} from "../shared/shifts.ts";
import { ShiftCard } from "./components/ShiftCard.tsx";

interface FilterOption {
  readonly value: ShiftFilter;
  readonly label: string;
}

const FILTER_OPTIONS: readonly FilterOption[] = [
  { value: "all", label: "すべて" },
  { value: "available", label: "出勤可能" },
  { value: "coming_soon", label: "準備中" },
] as const;

interface AppProps {
  readonly roles?: readonly ShiftRole[];
}

export function App({ roles = SHIFT_ROLES }: AppProps) {
  const [filter, setFilter] = useState<ShiftFilter>("all");
  const [selectedRoleId, setSelectedRoleId] = useState<ShiftRoleId | null>(
    null,
  );

  const counts = countShiftsByStatus(roles);
  const visibleRoles = filterShiftRoles(roles, filter);
  const selectedRole = findShiftRoleById(roles, selectedRoleId);

  const handleSelectRole = (roleId: ShiftRoleId) => {
    setSelectedRoleId((current) => (current === roleId ? null : roleId));
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
              Rental Tatchan
            </p>
            <p className="text-base font-bold text-stone-900">
              レンタルたっちゃん
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-stone-200 bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700">
            Preview v0.1
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <section className="max-w-2xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">
            必要なときだけ、「たっちゃん」を雇えるアプリ。
          </h1>
          <p className="mt-4 text-base leading-relaxed text-stone-600">
            陸上指導・教育・仕組み化の経験と判断基準を、役割ごとのシフトとして必要な分だけ借りられるパーソナルAIサービスです。
          </p>
        </section>

        <section
          aria-label="シフトの絞り込み"
          className="mt-8 flex flex-wrap items-center gap-2"
        >
          {FILTER_OPTIONS.map((option) => {
            const isActive = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilter(option.value)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  isActive
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                }`}
              >
                <span>{option.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    isActive
                      ? "bg-emerald-800 text-emerald-50"
                      : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {counts[option.value]}
                </span>
              </button>
            );
          })}
        </section>

        <div aria-live="polite">
          {selectedRole && (
            <section className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-800">
                    {selectedRole.status === "available"
                      ? "シフト選択中"
                      : "近日公開予定のシフト"}
                  </p>
                  <h2 className="mt-1 text-base font-bold text-stone-900">
                    {selectedRole.title}
                  </h2>
                  <p className="mt-1 text-sm text-stone-700">
                    {selectedRole.status === "available"
                      ? "この枠の対話画面と相談チケット機能を次のフェーズで接続します。"
                      : "現在準備中です。需要を見ながら順次オープンします。"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRoleId(null)}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  閉じる
                </button>
              </div>
            </section>
          )}
        </div>

        <section aria-label="シフト一覧" className="mt-8">
          {visibleRoles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-stone-700">
                条件に一致するシフトがまだありません。
              </p>
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                すべてのシフトを表示
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {visibleRoles.map((role) => (
                <ShiftCard
                  key={role.id}
                  role={role}
                  isSelected={selectedRoleId === role.id}
                  onSelect={handleSelectRole}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
