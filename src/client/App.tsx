import {
  type FormEvent,
  type KeyboardEvent,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_SUBSCRIPTION_SUMMARY,
  type SubscriptionSummaryDto,
  isSubscriptionSummaryDto,
} from "../shared/billing.ts";
import {
  BOT_STARTER_CATEGORIES,
  BOT_STARTER_QUESTIONS,
  type BotChatResponse,
  type BotConversationTurn,
  type BotStarterCategoryId,
  MAX_BOT_HISTORY_MESSAGES,
  MAX_BOT_QUESTION_LENGTH,
  buildBotShareText,
  buildBotShareUrl,
  isBotChatResponse,
} from "../shared/tatchan-bot.ts";
import type {
  BotDirectCtaSource,
  ClientTelemetryEvent,
} from "../shared/telemetry.ts";
import { AppFooter } from "./components/AppFooter.tsx";
import {
  CheckIcon,
  CopyIcon,
  RotateCcwIcon,
  ShareIcon,
} from "./components/Icons.tsx";
import { TatchanAvatar } from "./components/TatchanAvatar.tsx";
import {
  type AppRoute,
  resolveAppRouteFromPathname,
  syncRouteMetadata,
} from "./router.ts";
import { createSessionId, sendTelemetryEvent } from "./telemetry.ts";

const AdminTicketsView = lazy(() =>
  import("./components/AdminTicketsView.tsx").then((m) => ({
    default: m.AdminTicketsView,
  })),
);
const CheckoutSuccessView = lazy(() =>
  import("./components/CheckoutSuccessView.tsx").then((m) => ({
    default: m.CheckoutSuccessView,
  })),
);
const DirectChatView = lazy(() =>
  import("./components/DirectChatView.tsx").then((m) => ({
    default: m.DirectChatView,
  })),
);
const LegalPageView = lazy(() =>
  import("./components/LegalPageView.tsx").then((m) => ({
    default: m.LegalPageView,
  })),
);
const PricingView = lazy(() =>
  import("./components/PricingView.tsx").then((m) => ({
    default: m.PricingView,
  })),
);
const TipSuccessView = lazy(() =>
  import("./components/TipSuccessView.tsx").then((m) => ({
    default: m.TipSuccessView,
  })),
);
const TipView = lazy(() =>
  import("./components/TipView.tsx").then((m) => ({
    default: m.TipView,
  })),
);

type BotChatMessage =
  | {
      readonly id: string;
      readonly role: "user";
      readonly text: string;
    }
  | {
      readonly id: string;
      readonly role: "assistant";
      readonly response: BotChatResponse;
    }
  | {
      readonly id: string;
      readonly role: "error";
      readonly text: string;
    };

export interface AppProps {
  readonly onTrackEvent?: (event: ClientTelemetryEvent) => void;
}

function buildRecentHistory(
  messages: readonly BotChatMessage[],
): readonly BotConversationTurn[] {
  const turns: BotConversationTurn[] = [];
  for (const msg of messages) {
    if (msg.role === "user") {
      turns.push({ role: "user", text: msg.text });
    } else if (msg.role === "assistant") {
      turns.push({ role: "assistant", text: msg.response.answer });
    }
  }
  return turns.slice(-MAX_BOT_HISTORY_MESSAGES);
}

const BOT_SESSION_MESSAGES_KEY = "tatchan_bot_session_messages_v1";
const MAX_STORED_BOT_MESSAGES = 40;

function loadStoredMessages(): readonly BotChatMessage[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(BOT_SESSION_MESSAGES_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    const restored: BotChatMessage[] = [];
    for (const item of parsed.slice(-MAX_STORED_BOT_MESSAGES)) {
      if (!item || typeof item !== "object") {
        continue;
      }
      const obj = item as Record<string, unknown>;
      if (typeof obj.id !== "string" || obj.id.length === 0) {
        continue;
      }
      if (
        (obj.role === "user" || obj.role === "error") &&
        typeof obj.text === "string" &&
        obj.text.length > 0
      ) {
        restored.push({ id: obj.id, role: obj.role, text: obj.text });
      } else if (obj.role === "assistant" && isBotChatResponse(obj.response)) {
        restored.push({
          id: obj.id,
          role: "assistant",
          response: obj.response,
        });
      }
    }
    return restored;
  } catch {
    return [];
  }
}

function saveStoredMessages(messages: readonly BotChatMessage[]): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    if (messages.length === 0) {
      window.sessionStorage.removeItem(BOT_SESSION_MESSAGES_KEY);
      return;
    }
    window.sessionStorage.setItem(
      BOT_SESSION_MESSAGES_KEY,
      JSON.stringify(messages.slice(-MAX_STORED_BOT_MESSAGES)),
    );
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function App({ onTrackEvent = sendTelemetryEvent }: AppProps) {
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined"
      ? resolveAppRouteFromPathname(window.location.pathname)
      : "/",
  );
  const [subscription, setSubscription] = useState<SubscriptionSummaryDto>(
    DEFAULT_SUBSCRIPTION_SUMMARY,
  );
  const [messages, setMessages] = useState<readonly BotChatMessage[]>(() =>
    loadStoredMessages(),
  );
  const [inputValue, setInputValue] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [directPrefillQuestion, setDirectPrefillQuestion] = useState<
    string | null
  >(null);
  const [starterCategory, setStarterCategory] =
    useState<BotStarterCategoryId>("all");
  const [repliedTicketCount, setRepliedTicketCount] = useState(0);
  const [expandedSourceIds, setExpandedSourceIds] = useState<
    Readonly<Record<string, boolean>>
  >({});

  const messageSeqRef = useRef(1000);
  const messagesRef = useRef<readonly BotChatMessage[]>([]);
  messagesRef.current = messages;

  useEffect(() => {
    saveStoredMessages(messages);
  }, [messages]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const resetInputHeight = useCallback(() => {
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
  }, []);
  const sessionIdRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  const getSessionId = useCallback(() => {
    if (sessionIdRef.current === null) {
      sessionIdRef.current = createSessionId();
    }
    return sessionIdRef.current;
  }, []);

  const refreshSubscription = useCallback(async () => {
    try {
      const res = await fetch("/api/stripe/subscription", {
        cache: "no-store",
      });
      if (!res.ok) {
        return;
      }
      const raw = (await res.json()) as unknown;
      if (isMountedRef.current && isSubscriptionSummaryDto(raw)) {
        setSubscription(raw);
      }
    } catch {
      // Fail silently; default free summary stays active.
    }
  }, []);

  const refreshRepliedTicketCount = useCallback(async () => {
    try {
      const res = await fetch("/api/direct-tickets/mine", {
        cache: "no-store",
      });
      if (!res.ok) {
        return;
      }
      const raw = (await res.json().catch(() => null)) as {
        readonly tickets?: readonly { readonly status?: string }[];
      } | null;
      if (!isMountedRef.current || !Array.isArray(raw?.tickets)) {
        return;
      }
      const count = raw.tickets.filter((t) => t?.status === "replied").length;
      setRepliedTicketCount(count);
    } catch {
      // Fail silently so unread badge check never disturbs chat.
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void refreshSubscription();
    void refreshRepliedTicketCount();
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, [refreshSubscription, refreshRepliedTicketCount]);

  useEffect(() => {
    if (currentRoute === "/") {
      void refreshRepliedTicketCount();
    }
  }, [currentRoute, refreshRepliedTicketCount]);

  useEffect(() => {
    syncRouteMetadata(currentRoute);
  }, [currentRoute]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const handlePopState = () => {
      setCurrentRoute(resolveAppRouteFromPathname(window.location.pathname));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (currentRoute === "/" && (messages.length > 0 || isSending)) {
      endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
    }
  }, [currentRoute, messages.length, isSending]);

  const navigateTo = useCallback((route: AppRoute) => {
    if (route !== "/direct") {
      setDirectPrefillQuestion(null);
    }
    setCurrentRoute(route);
    if (typeof window !== "undefined") {
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (route !== currentUrl) {
        try {
          window.history.pushState(window.history.state, "", route);
        } catch {
          // Ignore opaque origin history errors.
        }
      }
    }
  }, []);

  const clearDirectPrefill = useCallback(() => {
    setDirectPrefillQuestion(null);
  }, []);

  const openDirectWithQuestion = useCallback(
    (question: string, source: BotDirectCtaSource = "action_bar") => {
      onTrackEvent({
        schemaVersion: 1,
        event: "bot_direct_cta_clicked",
        sessionId: getSessionId(),
        source,
      });
      setDirectPrefillQuestion(question);
      navigateTo("/direct");
    },
    [getSessionId, navigateTo, onTrackEvent],
  );

  const nextId = useCallback(() => {
    const id = `bot-${Date.now()}-${messageSeqRef.current}`;
    messageSeqRef.current += 1;
    return id;
  }, []);

  const sendQuestion = useCallback(
    async (
      rawQuestion: string,
      options?: { readonly starterCategory?: BotStarterCategoryId },
    ) => {
      const question = rawQuestion.trim();
      if (!question || isSending) {
        return;
      }
      const sessionId = getSessionId();
      if (options?.starterCategory) {
        onTrackEvent({
          schemaVersion: 1,
          event: "bot_starter_clicked",
          sessionId,
          category: options.starterCategory,
        });
      }
      const history = buildRecentHistory(messagesRef.current);
      const userMsg: BotChatMessage = {
        id: nextId(),
        role: "user",
        text: question,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInputValue("");
      resetInputHeight();
      setIsSending(true);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-session-id": sessionId,
          },
          body: JSON.stringify({ question, history }),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as {
          readonly error?: { readonly message?: string };
        } | null;

        if (!isMountedRef.current) {
          return;
        }
        if (!res.ok) {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              role: "error",
              text:
                data?.error?.message ??
                "うまく回答を作れませんでした。少し時間をおいてお試しください。",
            },
          ]);
          return;
        }
        if (!isBotChatResponse(data)) {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              role: "error",
              text: "回答データの形式を確認できませんでした。もう一度お試しください。",
            },
          ]);
          return;
        }
        onTrackEvent({
          schemaVersion: 1,
          event: "bot_chat_completed",
          sessionId,
          mode: data.mode,
          confidence: data.confidence,
          quotaExceeded: Boolean(data.quotaExceeded),
        });
        setMessages((prev) => [
          ...prev,
          { id: nextId(), role: "assistant", response: data },
        ]);
      } catch (err: unknown) {
        if (controller.signal.aborted || !isMountedRef.current) {
          return;
        }
        const message =
          err instanceof Error && err.name === "AbortError"
            ? "通信がキャンセルされました。"
            : "通信に失敗しました。ネットワーク環境を確認してお試しください。";
        setMessages((prev) => [
          ...prev,
          { id: nextId(), role: "error", text: message },
        ]);
      } finally {
        if (isMountedRef.current) {
          setIsSending(false);
        }
      }
    },
    [getSessionId, isSending, nextId, onTrackEvent, resetInputHeight],
  );

  const handleReset = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setInputValue("");
    resetInputHeight();
    setIsSending(false);
    setCopiedId(null);
    setSharedId(null);
    setExpandedSourceIds({});
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendQuestion(inputValue);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      void sendQuestion(inputValue);
    }
  };

  const handleCopyAnswer = async (id: string, text: string) => {
    if (typeof navigator?.clipboard?.writeText !== "function") {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 2000);
    } catch {
      // Ignore clipboard failures safely.
    }
  };

  const handleShareBot = async (
    id: string,
    context?: {
      readonly question?: string;
      readonly answer?: string;
      readonly confidence?: BotChatResponse["confidence"];
    },
  ) => {
    const shareUrl = buildBotShareUrl(
      typeof window !== "undefined" ? window.location.origin : undefined,
    );
    const hasExcerpt = Boolean(
      context?.question?.trim() &&
        context?.answer?.trim() &&
        context?.confidence !== "none",
    );
    onTrackEvent({
      schemaVersion: 1,
      event: "bot_share_clicked",
      sessionId: getSessionId(),
      hasExcerpt,
    });
    const shareText = buildBotShareText(context);
    if (typeof navigator?.share === "function") {
      try {
        await navigator.share({
          title: "たっちゃんBot",
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall through to copy link.
      }
    }
    if (typeof navigator?.clipboard?.writeText === "function") {
      try {
        await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
        setSharedId(id);
        window.setTimeout(() => {
          setSharedId((cur) => (cur === id ? null : cur));
        }, 2000);
      } catch {
        // Ignore clipboard failures safely.
      }
    }
  };

  const handleTrackPricingAction = useCallback(
    (
      action:
        | "checkout_clicked"
        | "portal_clicked"
        | "sync_code_issued"
        | "sync_code_restored",
    ) => {
      onTrackEvent({
        schemaVersion: 1,
        event: action,
        sessionId: getSessionId(),
      });
    },
    [getSessionId, onTrackEvent],
  );

  const handleTrackTipCheckout = useCallback(
    (amountJpy: number) => {
      onTrackEvent({
        schemaVersion: 1,
        event: "tip_checkout_clicked",
        sessionId: getSessionId(),
        roleId: null,
        amountJpy,
      });
    },
    [getSessionId, onTrackEvent],
  );

  const latestAssistantIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === "assistant") {
        return i;
      }
    }
    return -1;
  })();

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      <header className="shrink-0 border-b border-slate-200/80 bg-white/90 px-3 py-2.5 backdrop-blur-sm sm:px-5">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigateTo("/")}
            className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <TatchanAvatar roleId={null} size="sm" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold leading-tight text-slate-900 sm:text-base">
                たっちゃんBot
              </h1>
              <p className="truncate text-[11px] font-medium text-emerald-800 sm:text-xs">
                たっちゃん本人の公開情報から回答
              </p>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-2">
            {repliedTicketCount > 0 && currentRoute !== "/direct" && (
              <button
                type="button"
                onClick={() => navigateTo("/direct")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <span>返信あり {repliedTicketCount}件</span>
              </button>
            )}

            {currentRoute === "/" && messages.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="会話をクリア"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
              >
                <RotateCcwIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">会話をクリア</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {currentRoute === "/" ? (
        <>
          <main
            aria-label="たっちゃんBot とのチャット"
            className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-6"
          >
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
              {messages.length === 0 ? (
                <section className="space-y-6 py-4 sm:py-8">
                  <div className="flex flex-col items-center space-y-3 text-center">
                    <TatchanAvatar roleId={null} size="lg" />
                    <div className="space-y-1.5">
                      <h2 className="heading-tight text-xl font-bold text-slate-900 sm:text-2xl">
                        たっちゃんに聞いてみる
                      </h2>
                      <p className="mx-auto max-w-[52ch] text-sm leading-relaxed text-slate-600">
                        熊本で走り・教え・つくるたっちゃんの公開情報をもとに答えます。分からないことや未公開のことは、推測せず正直に「分からない」と返します。
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-center text-xs font-semibold text-slate-500">
                      まずはここから聞いてみる
                    </p>
                    <div
                      role="tablist"
                      aria-label="質問のジャンル"
                      className="flex flex-wrap justify-center gap-1.5"
                    >
                      {BOT_STARTER_CATEGORIES.map((cat) => {
                        const selected = starterCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setStarterCategory(cat.id)}
                            className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                              selected
                                ? "border-emerald-700 bg-emerald-700 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50"
                            }`}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      {(
                        BOT_STARTER_CATEGORIES.find(
                          (cat) => cat.id === starterCategory,
                        )?.questions ?? BOT_STARTER_QUESTIONS
                      ).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => {
                            void sendQuestion(q, { starterCategory });
                          }}
                          className="inline-flex min-h-11 items-center rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-left text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:text-sm"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>

                  <AppFooter currentRoute="/" onNavigate={navigateTo} />
                </section>
              ) : (
                <>
                  {messages.map((msg, idx) => {
                    if (msg.role === "user") {
                      return (
                        <div key={msg.id} className="flex justify-end">
                          <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-emerald-700 px-4 py-2.5 text-sm leading-relaxed text-white shadow-xs sm:max-w-[72%]">
                            {msg.text}
                          </p>
                        </div>
                      );
                    }

                    if (msg.role === "error") {
                      return (
                        <div key={msg.id} className="flex items-start gap-2.5">
                          <TatchanAvatar roleId={null} size="sm" />
                          <p
                            role="alert"
                            className="max-w-[86%] rounded-2xl rounded-tl-sm border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm leading-relaxed text-rose-900"
                          >
                            {msg.text}
                          </p>
                        </div>
                      );
                    }

                    const { response } = msg;
                    const isLatest = idx === latestAssistantIndex;
                    const precedingQuestion = (() => {
                      for (let j = idx - 1; j >= 0; j -= 1) {
                        const prev = messages[j];
                        if (prev?.role === "user") {
                          return prev.text;
                        }
                      }
                      return "";
                    })();

                    return (
                      <div key={msg.id} className="flex items-start gap-2.5">
                        <TatchanAvatar roleId={null} size="sm" />
                        <div className="min-w-0 max-w-[88%] space-y-2.5 sm:max-w-[80%]">
                          <article className="space-y-3 rounded-2xl rounded-tl-sm border border-slate-200/90 bg-white px-4 py-3 shadow-xs">
                            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-900">
                              {response.answer}
                            </p>

                            {response.quotaExceeded && (
                              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
                                <p>
                                  本日の AI
                                  回答上限に達したため、公開情報からの抜粋で返しました。
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => navigateTo("/pricing")}
                                    className="min-h-8 shrink-0 rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-semibold text-amber-950 hover:bg-amber-100"
                                  >
                                    料金プランを見る（¥480）
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openDirectWithQuestion(
                                        precedingQuestion,
                                        "quota",
                                      )
                                    }
                                    className="min-h-8 shrink-0 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 font-semibold text-emerald-900 hover:bg-emerald-50"
                                  >
                                    本人に直接聞く（¥100）
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  response.confidence === "none"
                                    ? "bg-slate-100 text-slate-600"
                                    : "bg-emerald-50 text-emerald-900"
                                }`}
                              >
                                {response.confidence === "none"
                                  ? "公開情報なし"
                                  : response.mode === "ai"
                                    ? `根拠 ${response.sources.length}件・AI回答`
                                    : `根拠 ${response.sources.length}件・抜粋回答`}
                              </span>

                              {response.aiUsage && !response.quotaExceeded && (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
                                  本日のAI回答：あと{" "}
                                  {Math.max(
                                    0,
                                    response.aiUsage.limit -
                                      response.aiUsage.used,
                                  )}
                                  回
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  void handleCopyAnswer(
                                    msg.id,
                                    response.answer,
                                  );
                                }}
                                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <CheckIcon className="h-3 w-3 text-emerald-700" />
                                    <span>コピー済み</span>
                                  </>
                                ) : (
                                  <>
                                    <CopyIcon className="h-3 w-3" />
                                    <span>コピー</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  void handleShareBot(msg.id, {
                                    question: precedingQuestion,
                                    answer: response.answer,
                                    confidence: response.confidence,
                                  });
                                }}
                                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                {sharedId === msg.id ? (
                                  <>
                                    <CheckIcon className="h-3 w-3 text-emerald-700" />
                                    <span>リンクをコピー</span>
                                  </>
                                ) : (
                                  <>
                                    <ShareIcon className="h-3 w-3" />
                                    <span>共有</span>
                                  </>
                                )}
                              </button>

                              {response.confidence !== "none" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openDirectWithQuestion(
                                      precedingQuestion,
                                      "action_bar",
                                    )
                                  }
                                  className="inline-flex min-h-8 items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                                >
                                  本人に直接聞く
                                </button>
                              )}
                            </div>

                            {response.confidence === "none" && (
                              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                                <p className="text-xs leading-relaxed text-emerald-950">
                                  公開情報にはない内容なので、たっちゃん本人に直接聞けます。
                                </p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openDirectWithQuestion(
                                      precedingQuestion,
                                      "no_info",
                                    )
                                  }
                                  className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:w-auto"
                                >
                                  この質問をたっちゃん本人に直接聞く（1回 ¥100）
                                </button>
                              </div>
                            )}

                            {response.sources.length > 0 &&
                              (() => {
                                const episodeCount = response.sources.filter(
                                  (src) => src.label.startsWith("実体験："),
                                ).length;
                                return (
                                  <details className="rounded-xl border border-slate-200/80 bg-slate-50/80 text-xs">
                                    <summary className="min-h-9 cursor-pointer select-none px-3 py-2 font-semibold text-slate-700">
                                      根拠になったたっちゃんの情報（
                                      {response.sources.length}件
                                      {episodeCount > 0
                                        ? `・実体験${episodeCount}件含む`
                                        : ""}
                                      ）
                                    </summary>
                                    <ul className="divide-y divide-slate-200/70 border-t border-slate-200/70 px-3">
                                      {(expandedSourceIds[msg.id]
                                        ? response.sources
                                        : response.sources.slice(0, 5)
                                      ).map((src) => {
                                        const isEpisode =
                                          src.label.startsWith("実体験：");
                                        return (
                                          <li
                                            key={src.id}
                                            className="flex flex-col items-start gap-1.5 py-2.5 leading-relaxed text-slate-700"
                                          >
                                            <span className="flex max-w-full flex-wrap items-center gap-1.5">
                                              {isEpisode && (
                                                <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold leading-none text-emerald-900">
                                                  実体験
                                                </span>
                                              )}
                                              <span
                                                className={`max-w-full break-words rounded-lg border px-2 py-0.5 text-[11px] font-semibold leading-snug ${
                                                  isEpisode
                                                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                                                    : "border-slate-300 bg-white text-slate-800"
                                                }`}
                                              >
                                                {isEpisode
                                                  ? src.label.replace(
                                                      /^実体験：/,
                                                      "",
                                                    )
                                                  : src.label}
                                              </span>
                                            </span>
                                            <span className="w-full min-w-0 break-words text-xs leading-relaxed text-slate-700">
                                              {src.content}
                                            </span>
                                          </li>
                                        );
                                      })}
                                    </ul>
                                    {response.sources.length > 5 &&
                                      !expandedSourceIds[msg.id] && (
                                        <div className="border-t border-slate-200/70 px-3 py-2">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setExpandedSourceIds((prev) => ({
                                                ...prev,
                                                [msg.id]: true,
                                              }))
                                            }
                                            className="min-h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                          >
                                            残りの根拠{" "}
                                            {response.sources.length - 5}
                                            件を表示
                                          </button>
                                        </div>
                                      )}
                                  </details>
                                );
                              })()}
                          </article>

                          {isLatest &&
                            !isSending &&
                            response.followUpQuestions.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {response.followUpQuestions.map((fq) => (
                                  <button
                                    key={fq}
                                    type="button"
                                    onClick={() => {
                                      void sendQuestion(fq);
                                    }}
                                    className="inline-flex min-h-9 items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-950"
                                  >
                                    {fq}
                                  </button>
                                ))}
                              </div>
                            )}
                        </div>
                      </div>
                    );
                  })}

                  {isSending && (
                    <div className="flex items-start gap-2.5">
                      <TatchanAvatar roleId={null} size="sm" />
                      <div
                        aria-live="polite"
                        className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-xs"
                      >
                        たっちゃんの情報から探しています...
                      </div>
                    </div>
                  )}
                </>
              )}
              <div ref={endRef} />
            </div>
          </main>

          <div className="shrink-0 border-t border-slate-200/80 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-5">
            <form
              onSubmit={handleSubmit}
              className="mx-auto w-full max-w-3xl space-y-1.5"
            >
              <div className="flex items-end gap-2">
                <label htmlFor="bot-question-input" className="sr-only">
                  たっちゃんへの質問
                </label>
                <textarea
                  ref={inputRef}
                  id="bot-question-input"
                  rows={1}
                  maxLength={MAX_BOT_QUESTION_LENGTH}
                  value={inputValue}
                  disabled={isSending}
                  onChange={(event) => {
                    setInputValue(event.target.value);
                    const el = event.currentTarget;
                    el.style.height = "auto";
                    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="たっちゃんに質問を入力..."
                  className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isSending || inputValue.trim().length === 0}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  送信
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                会話本文はDBに保存しません。個人情報や機密情報は入力しないでください。
              </p>
            </form>
          </div>
        </>
      ) : (
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center p-6 text-sm font-medium text-slate-600">
              読み込み中...
            </div>
          }
        >
          {currentRoute === "/direct" ? (
            <DirectChatView
              prefillQuestion={directPrefillQuestion}
              onClearPrefill={clearDirectPrefill}
              onNavigate={navigateTo}
            />
          ) : currentRoute === "/admin" ? (
            <AdminTicketsView onNavigate={navigateTo} />
          ) : currentRoute === "/pricing" ? (
            <PricingView
              subscription={subscription}
              onRefreshSubscription={refreshSubscription}
              onTrackAction={handleTrackPricingAction}
              onNavigate={navigateTo}
            />
          ) : currentRoute === "/pricing/success" ? (
            <CheckoutSuccessView
              onSubscriptionUpdated={setSubscription}
              onNavigate={navigateTo}
            />
          ) : currentRoute === "/tip" ? (
            <TipView
              roleId={null}
              onTrackCheckout={handleTrackTipCheckout}
              onNavigate={navigateTo}
            />
          ) : currentRoute === "/tip/success" ? (
            <TipSuccessView onNavigate={navigateTo} />
          ) : (
            <LegalPageView route={currentRoute} onNavigate={navigateTo} />
          )}
        </Suspense>
      )}
    </div>
  );
}

export default App;
