import type { AppRoute } from "../router.ts";

interface AppFooterProps {
  readonly currentRoute: AppRoute;
  readonly onNavigate: (route: AppRoute) => void;
}

const FOOTER_LINKS: readonly {
  readonly route: AppRoute;
  readonly label: string;
}[] = [
  { route: "/pricing", label: "料金プラン" },
  { route: "/direct", label: "本人に直接相談（¥100）" },
  { route: "/tip", label: "応援する" },
  { route: "/request", label: "開示請求・個別窓口" },
  { route: "/tokutei", label: "特定商取引法に基づく表記" },
  { route: "/terms", label: "利用規約" },
  { route: "/privacy", label: "プライバシーポリシー" },
  { route: "/contact", label: "お問い合わせ" },
];

export function AppFooter({ currentRoute, onNavigate }: AppFooterProps) {
  return (
    <footer className="mt-6 border-t border-slate-200/80 pt-4 pb-2 print:hidden">
      <nav
        aria-label="フッターリンク"
        className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 text-xs text-slate-600"
      >
        {FOOTER_LINKS.map((item) => {
          const active = currentRoute === item.route;
          return (
            <a
              key={item.route}
              href={item.route}
              aria-current={active ? "page" : undefined}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey ||
                  event.button !== 0
                ) {
                  return;
                }
                event.preventDefault();
                onNavigate(item.route);
              }}
              className={`inline-flex min-h-11 items-center rounded-lg px-2.5 py-1 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 ${
                active ? "font-bold text-slate-900" : ""
              }`}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
      <p className="mt-1 text-center text-[11px] text-slate-500">
        © 2026 レンタルたっちゃん（rental.tatchan.app）
      </p>
    </footer>
  );
}
