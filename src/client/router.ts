export type AppRoute =
  | "/"
  | "/direct"
  | "/admin"
  | "/pricing"
  | "/pricing/success"
  | "/tip"
  | "/tip/success"
  | "/tokutei"
  | "/terms"
  | "/privacy";

const ROUTE_TITLES: Readonly<Record<AppRoute, string>> = {
  "/": "たっちゃんBot — たっちゃん本人の公開情報から答えるBot",
  "/direct": "本人に直接聞く（1回 ¥100） | たっちゃんBot",
  "/admin": "管理画面 | たっちゃんBot",
  "/pricing": "料金プラン | たっちゃんBot",
  "/pricing/success": "お申し込み確認中 | たっちゃんBot",
  "/tip": "応援する（投げ銭） | たっちゃんBot",
  "/tip/success": "応援ありがとうございます | たっちゃんBot",
  "/tokutei": "特定商取引法に基づく表記 | たっちゃんBot",
  "/terms": "利用規約 | たっちゃんBot",
  "/privacy": "プライバシーポリシー | たっちゃんBot",
};

const KNOWN_ROUTES: ReadonlySet<string> = new Set<AppRoute>([
  "/",
  "/direct",
  "/admin",
  "/pricing",
  "/pricing/success",
  "/tip",
  "/tip/success",
  "/tokutei",
  "/terms",
  "/privacy",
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
