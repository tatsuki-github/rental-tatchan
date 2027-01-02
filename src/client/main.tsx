import { Component, type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./index.css";

const RELOAD_GUARD_KEY = "rt_chunk_reload_attempted";

window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  try {
    if (!window.sessionStorage.getItem(RELOAD_GUARD_KEY)) {
      window.sessionStorage.setItem(RELOAD_GUARD_KEY, "1");
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

class RootErrorBoundary extends Component<
  { readonly children: ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidMount(): void {
    try {
      window.sessionStorage.removeItem(RELOAD_GUARD_KEY);
    } catch {
      // Ignore storage access errors.
    }
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 px-6 text-center text-slate-900">
          <h1 className="text-lg font-bold">画面の読み込みに失敗しました</h1>
          <p className="max-w-sm text-sm leading-relaxed text-slate-600">
            更新直後のキャッシュが残っている可能性があります。再読み込みをお試しください。
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            再読み込みする
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root was not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </StrictMode>,
);
