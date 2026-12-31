export type AppRoute =
  | "/"
  | "/pricing"
  | "/pricing/success"
  | "/tip"
  | "/tip/success"
  | "/direct"
  | "/admin"
  | "/request"
  | "/tokutei"
  | "/terms"
  | "/privacy"
  | "/contact";

const ROUTE_TITLES: Readonly<Record<AppRoute, string>> = {
  "/": "レンタルたっちゃん",
  "/pricing": "料金プラン | レンタルたっちゃん",
  "/pricing/success": "お申し込み確認中 | レンタルたっちゃん",
  "/tip": "応援する（投げ銭） | レンタルたっちゃん",
  "/tip/success": "応援ありがとうございます | レンタルたっちゃん",
  "/direct": "本人に直接相談（1回 ¥100） | レンタルたっちゃん",
  "/admin": "管理画面 | レンタルたっちゃん",
  "/request": "本人に直接依頼する | レンタルたっちゃん",
  "/tokutei": "特定商取引法に基づく表記 | レンタルたっちゃん",
  "/terms": "利用規約 | レンタルたっちゃん",
  "/privacy": "プライバシーポリシー | レンタルたっちゃん",
  "/contact": "お問い合わせ | レンタルたっちゃん",
};

const KNOWN_ROUTES: ReadonlySet<string> = new Set<AppRoute>([
  "/",
  "/pricing",
  "/pricing/success",
  "/tip",
  "/tip/success",
  "/direct",
  "/admin",
  "/request",
  "/tokutei",
  "/terms",
  "/privacy",
  "/contact",
]);

export function resolveAppRouteFromPathname(pathname: string): AppRoute {
  const normalized =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (KNOWN_ROUTES.has(normalized)) {
    return normalized as AppRoute;
  }
  return "/";
}

export function getRouteDocumentTitle(route: AppRoute): string {
  return ROUTE_TITLES[route];
}

let savedRobotsContent: string | null = null;
let injectedRobotsMeta = false;

export function syncRouteMetadata(route: AppRoute): void {
  if (typeof document === "undefined") {
    return;
  }
  document.title = getRouteDocumentTitle(route);
  const existing = document.querySelector('meta[name="robots"]');
  if (
    route === "/pricing/success" ||
    route === "/tip/success" ||
    route === "/direct" ||
    route === "/admin"
  ) {
    if (existing) {
      if (!injectedRobotsMeta && savedRobotsContent === null) {
        savedRobotsContent = existing.getAttribute("content");
      }
      existing.setAttribute("content", "noindex, nofollow");
    } else {
      const meta = document.createElement("meta");
      meta.setAttribute("name", "robots");
      meta.setAttribute("content", "noindex, nofollow");
      document.head.appendChild(meta);
      injectedRobotsMeta = true;
    }
  } else if (injectedRobotsMeta && existing) {
    existing.remove();
    injectedRobotsMeta = false;
    savedRobotsContent = null;
  } else if (existing && savedRobotsContent !== null) {
    existing.setAttribute("content", savedRobotsContent);
    savedRobotsContent = null;
  }
}
