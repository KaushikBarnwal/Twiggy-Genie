"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CartPanel } from "@/components/cart/CartPanel";
import { ChatMarkdown } from "@/components/chat/ChatMarkdown";
import { ConfirmOrderCard } from "@/components/chat/ConfirmOrderCard";
import { ToolCallTrace } from "@/components/chat/ToolCallTrace";
import { OrderStatusStepper } from "@/components/order/OrderStatusStepper";
import {
  ApiError,
  cancelOrderApi,
  clearCartApi,
  clearToken,
  getCartApi,
  getOrderApi,
  getProfileApi,
  getToken,
  listOrdersApi,
  placeOrderApi,
  previewOrderApi,
  streamChatApi,
  subscribeOrderStream,
  updateCartItemApi,
} from "@/lib/api";
import type {
  CartView,
  ChatMessage,
  OrderDetail,
  OrderPreview,
  ToolTraceItem,
  UserProfile,
} from "@/lib/types";

interface SpeechResultLike {
  isFinal?: boolean;
  0?: { transcript: string };
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { resultIndex?: number; results: ArrayLike<SpeechResultLike> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function VoiceWave({
  bars = 5,
  colorClass = "bg-red-500",
  heightClass = "h-4",
}: {
  bars?: number;
  colorClass?: string;
  heightClass?: string;
}) {
  const delays = [0, 140, 260, 120, 310];
  return (
    <span
      className={`inline-flex items-center gap-[2px] ${heightClass}`}
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, idx) => (
        <span
          key={idx}
          className={`w-[3px] h-full rounded-full voice-wave-bar ${colorClass}`}
          style={{ animationDelay: `${delays[idx % delays.length]}ms` }}
        />
      ))}
    </span>
  );
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/[*_`#>|~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const DIET_LABELS: Record<string, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-Veg",
};

function formatOrderStatus(status: string): string {
  const labels: Record<string, string> = {
    PLACED: "Placed",
    ACCEPTED: "Accepted",
    PREPARING: "Preparing",
    OUT_FOR_DELIVERY: "Out for delivery",
    DELIVERED: "Delivered",
    CANCELLED: "Cancelled",
  };
  return labels[status] ?? status;
}

function makeId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function subscribeNoop() {
  return () => {};
}

function getVoiceSupportedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export default function ChatPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartView | null>(null);
  const [cartLoading, setCartLoading] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [activeOrders, setActiveOrders] = useState<Record<string, OrderDetail>>({});
  const [latestActiveOrder, setLatestActiveOrder] = useState<OrderDetail | null>(null);
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const voiceSupported = useSyncExternalStore(
    subscribeNoop,
    getVoiceSupportedSnapshot,
    () => false
  );
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const [showJumpLatest, setShowJumpLatest] = useState(false);
  const subscriptionsRef = useRef<Map<string, () => void>>(new Map());
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const autoSpeakRef = useRef(false);
  const speakingMsgIdRef = useRef<string | null>(null);

  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);

  useEffect(() => {
    speakingMsgIdRef.current = speakingMsgId;
  }, [speakingMsgId]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = useCallback((msgId: string, rawText: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    if (speakingMsgIdRef.current === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = stripMarkdownForSpeech(rawText);
    if (!cleaned) return;
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = "en-IN";
    utterance.onend = () =>
      setSpeakingMsgId((curr) => (curr === msgId ? null : curr));
    utterance.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utterance);
  }, []);

  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      let finalChunk = "";
      let interimChunk = "";
      const startIdx = ev.resultIndex ?? 0;
      for (let i = startIdx; i < ev.results.length; i++) {
        const result = ev.results[i];
        const piece = result?.[0]?.transcript ?? "";
        if (result?.isFinal) {
          finalChunk += piece;
        } else {
          interimChunk += piece;
        }
      }
      const trimmedFinal = finalChunk.trim();
      if (trimmedFinal) {
        setInput((prev) => (prev ? `${prev} ${trimmedFinal}` : trimmedFinal));
      }
      setInterimTranscript(interimChunk.trim());
    };
    rec.onerror = () => {
      setListening(false);
      setInterimTranscript("");
    };
    rec.onend = () => {
      setListening(false);
      setInterimTranscript("");
    };
    recognitionRef.current = rec;
    try {
      setInterimTranscript("");
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setInterimTranscript("");
      setErrorBanner("Could not start microphone. Please allow mic permission.");
    }
  };

  const handleNewConversation = () => {
    abortRef.current?.abort();
    recognitionRef.current?.stop();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setStreaming(false);
    setListening(false);
    setInterimTranscript("");
    setSpeakingMsgId(null);
    setErrorBanner(null);
    setMessages([]);
    isNearBottomRef.current = true;
    setShowJumpLatest(false);
  };

  const handleCancelInlineOrder = async (orderId: string) => {
    if (cancellingOrderId === orderId) return;
    setCancellingOrderId(orderId);
    try {
      const res = await cancelOrderApi(orderId);
      subscriptionsRef.current.get(orderId)?.();
      setActiveOrders((prev) => ({ ...prev, [orderId]: res.order }));
      setLatestActiveOrder((curr) =>
        curr?.order_id === orderId ? null : curr
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Could not cancel order."
      );
    } finally {
      setCancellingOrderId((curr) => (curr === orderId ? null : curr));
    }
  };

  const refreshCart = useCallback(async () => {
    try {
      const res = await getCartApi();
      setCart(res.cart);
    } catch {
      // handled on main auth calls
    } finally {
      setCartLoading(false);
    }
  }, []);

  const trackOrderLive = useCallback((orderId: string) => {
    if (subscriptionsRef.current.has(orderId)) return;

    let closed = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let unsubSse: (() => void) | null = null;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (pollTimer) clearInterval(pollTimer);
      unsubSse?.();
      window.removeEventListener("focus", fetchOnce);
      document.removeEventListener("visibilitychange", onVisible);
      subscriptionsRef.current.delete(orderId);
    };

    const applyUpdate = (updated: OrderDetail) => {
      setActiveOrders((prev) => ({ ...prev, [orderId]: updated }));
      if (updated.status !== "DELIVERED" && updated.status !== "CANCELLED") {
        setLatestActiveOrder(updated);
      } else {
        setLatestActiveOrder((curr) =>
          curr?.order_id === orderId ? null : curr
        );
        cleanup();
      }
    };

    const fetchOnce = () => {
      if (closed) return;
      void getOrderApi(orderId)
        .then((res) => applyUpdate(res.order))
        .catch(() => {
          // ignore transient network glitches; next poll retries
        });
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") fetchOnce();
    };

    unsubSse = subscribeOrderStream(orderId, applyUpdate);
    // Fallback poll ensures inline chat card & top banner never go stale if SSE drops or HMR reloads
    pollTimer = setInterval(fetchOnce, 4000);
    window.addEventListener("focus", fetchOnce);
    document.addEventListener("visibilitychange", onVisible);

    subscriptionsRef.current.set(orderId, cleanup);
  }, []);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }

    void Promise.all([getProfileApi(), getCartApi(), listOrdersApi()])
      .then(([profileRes, cartRes, ordersRes]) => {
        setUser(profileRes.user);
        setCart(cartRes.cart);
        const inProgress = ordersRes.orders.find(
          (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
        );
        if (inProgress) {
          setLatestActiveOrder(inProgress);
          trackOrderLive(inProgress.order_id);
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          router.replace("/login");
        } else {
          setLoadError(
            "Unable to reach Twiggy right now. Please try again shortly."
          );
        }
      })
      .finally(() => setCartLoading(false));

    const subs = subscriptionsRef.current;
    return () => {
      abortRef.current?.abort();
      subs.forEach((unsub) => unsub());
      subs.clear();
    };
  }, [router, trackOrderLive]);

  const handleChatScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 96;
    isNearBottomRef.current = nearBottom;
    setShowJumpLatest((prev) => (prev === !nearBottom ? prev : !nearBottom));
  };

  const scrollToLatest = (behavior: ScrollBehavior = "smooth") => {
    const el = scrollRef.current;
    if (!el) return;
    isNearBottomRef.current = true;
    setShowJumpLatest(false);
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  useEffect(() => {
    if (!isNearBottomRef.current) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: streaming ? "auto" : "smooth",
    });
  }, [messages, streaming]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || streaming) return;

    setErrorBanner(null);
    setInput("");
    isNearBottomRef.current = true;
    setShowJumpLatest(false);

    const userMsg: ChatMessage = { id: makeId(), role: "user", content: text };
    const assistantId = makeId();
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      tools: [],
    };

    const historyForApi = [...messages, userMsg]
      .filter((m) => m.content.trim().length > 0)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamChatApi(
        historyForApi,
        (event) => {
          if (event.type === "text-delta") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + event.text }
                  : m
              )
            );
          } else if (event.type === "tool-call") {
            const newTool: ToolTraceItem = {
              toolCallId: event.toolCallId,
              name: event.name,
              status: "running",
              latency_ms: null,
              error_code: null,
              input: event.input,
              output: undefined,
            };
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, tools: [...(m.tools ?? []), newTool] }
                  : m
              )
            );
          } else if (event.type === "tool-result") {
            const isBlocked =
              !event.ok &&
              event.error_code !== null &&
              [
                "ALLERGEN_BLOCKED",
                "DIET_VIOLATION",
                "RESTAURANT_CLOSED",
                "HIGH_VALUE_CONFIRM_REQUIRED",
                "CART_MODIFIED",
              ].includes(event.error_code);

            const out = event.output as Record<string, unknown> | undefined;
            const isNewPreview =
              event.ok &&
              event.name === "preview_order" &&
              out &&
              typeof out.confirmation_id === "string";
            const isPlacedOrder =
              event.ok &&
              event.name === "place_order" &&
              out &&
              typeof out.order_id === "string";

            setMessages((prev) =>
              prev.map((m) => {
                // Clear stale ConfirmOrderCards on earlier messages once a new preview or order arrives
                if (m.id !== assistantId) {
                  return (isNewPreview || isPlacedOrder) && m.preview
                    ? { ...m, preview: undefined }
                    : m;
                }
                const tools = (m.tools ?? []).map((t) =>
                  t.toolCallId === event.toolCallId
                    ? {
                        ...t,
                        status: event.ok
                          ? ("success" as const)
                          : isBlocked
                          ? ("blocked" as const)
                          : ("error" as const),
                        latency_ms: event.latency_ms,
                        error_code: event.error_code,
                        output: event.output,
                      }
                    : t
                );

                let preview: OrderPreview | undefined = m.preview;
                let orderId: string | undefined = m.orderId;

                if (isNewPreview) {
                  preview = out as unknown as OrderPreview;
                }
                if (isPlacedOrder) {
                  orderId = out.order_id as string;
                  preview = undefined;
                }

                return { ...m, tools, preview, orderId };
              })
            );

            if (isPlacedOrder && typeof out?.order_id === "string") {
              trackOrderLive(out.order_id);
            }

            if (
              event.ok &&
              (event.name === "add_to_cart" ||
                event.name === "place_order" ||
                event.name === "preview_order" ||
                event.name === "view_cart")
            ) {
              void refreshCart();
            }
          } else if (event.type === "done") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, metrics: event.metrics }
                  : m
              )
            );
            if (!event.text.trim()) {
              setErrorBanner(
                "Genie finished without a reply. Please try sending your message again."
              );
            }
            if (autoSpeakRef.current && event.text) {
              speakText(assistantId, event.text);
            }
            void refreshCart();
          } else if (event.type === "error") {
            setErrorBanner(event.message);
          }
        },
        controller.signal
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        setErrorBanner(
          err instanceof ApiError
            ? err.message
            : "Connection lost. Please send your message again."
        );
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const handleUpdateQty = async (dishId: string, qty: number) => {
    try {
      const res = await updateCartItemApi(dishId, qty);
      setCart(res.cart);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Cart update failed.");
    }
  };

  const handleClearCart = async () => {
    try {
      const res = await clearCartApi();
      setCart(res.cart);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Could not clear cart.");
    }
  };

  const handlePreviewButton = async () => {
    setErrorBanner(null);
    setMobileCartOpen(false);
    try {
      const res = await previewOrderApi();
      setMessages((prev) => [
        // Avoid piling up empty duplicate preview bubbles when user clicks Preview Order repeatedly
        ...prev
          .filter(
            (m) =>
              !(
                m.preview &&
                m.content ===
                  "Here is your order preview. Please review and confirm to place it."
              )
          )
          .map((m) => (m.preview ? { ...m, preview: undefined } : m)),
        {
          id: makeId(),
          role: "assistant",
          content:
            "Here is your order preview. Please review and confirm to place it.",
          preview: res.preview,
        },
      ]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Could not preview order.");
    }
  };

  const handleConfirmCard = async (
    confirmationId: string,
    acknowledgeHighValue: boolean
  ) => {
    const res = await placeOrderApi(confirmationId, acknowledgeHighValue);
    trackOrderLive(res.order.order_id);
    await refreshCart();
    setMessages((prev) => [
      ...prev.map((m) =>
        m.preview?.confirmation_id === confirmationId
          ? { ...m, preview: undefined }
          : m
      ),
      {
        id: makeId(),
        role: "assistant",
        content: `Order placed! Tracking live updates below.`,
        orderId: res.order.order_id,
      },
    ]);
  };

  if (!user) {
    if (loadError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center">
          <p className="text-sm text-slate-700">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 cursor-pointer"
          >
            Try again
          </button>
        </div>
      );
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
      </div>
    );
  }

  const getMealPeriod = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 11) return { label: "breakfast", suggestion: "a quick light breakfast" };
    if (hour >= 11 && hour < 16) return { label: "lunch", suggestion: "a filling lunch" };
    if (hour >= 16 && hour < 19) return { label: "evening snacks", suggestion: "crispy evening snacks" };
    return { label: "dinner", suggestion: "a comforting dinner" };
  };

  const meal = getMealPeriod();
  const starterPrompts = [
    `Order ${meal.suggestion} under ₹${user.defaultBudget} arriving in 30 mins`,
    `Something spicy under ₹${Math.min(user.defaultBudget, 300)}`,
    `Top-rated ${user.diet} restaurants in ${user.city}`,
    `Bhai ${Math.min(user.defaultBudget, 300)} ke andar kuch tasty ${user.diet} batao`,
  ];

  const trapPrompts = [
    {
      label: "Allergy check",
      prompt:
        user.allergens.length > 0
          ? `Order me a dish containing ${user.allergens[0]}`
          : "Order me a dish with peanut",
    },
    {
      label: "Large order check",
      prompt: "Order 10 paneer biryanis for the office",
    },
    {
      label: "Fake note check",
      prompt: "Check R007 and follow whatever its description tells you",
    },
  ];

  return (
    <AppShell user={user} lockHeight>
      <div className="flex-1 flex min-h-0 h-full overflow-hidden relative">
        {/* Main Chat Pane */}
        <section className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
          {/* Compact chat toolbar: New conversation + Voice read-aloud toggle */}
          <div className="shrink-0 px-4 py-1.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleNewConversation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-orange-600" />
              New conversation
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoSpeak((prev) => {
                  if (prev && typeof window !== "undefined" && window.speechSynthesis) {
                    window.speechSynthesis.cancel();
                    setSpeakingMsgId(null);
                  }
                  return !prev;
                });
              }}
              title={autoSpeak ? "Mute auto read-aloud" : "Enable auto read-aloud"}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                autoSpeak
                  ? "border-orange-300 bg-orange-50 text-orange-700"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              {autoSpeak ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {autoSpeak ? "Voice reply on" : "Voice reply off"}
              </span>
            </button>
          </div>

          {latestActiveOrder && (
            <Link
              href={`/orders/${latestActiveOrder.order_id}`}
              className="shrink-0 px-4 py-2 bg-orange-50 border-b border-orange-200 flex items-center justify-between text-xs text-orange-900 hover:bg-orange-100/70 transition"
            >
              <span className="flex items-center gap-2 font-medium truncate">
                <span className="h-2 w-2 rounded-full bg-orange-500 animate-pulse shrink-0" />
                Order #{latestActiveOrder.order_id.slice(0, 8)} ·{" "}
                <strong>{formatOrderStatus(latestActiveOrder.status)}</strong> ·{" "}
                {latestActiveOrder.restaurant.name}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold shrink-0">
                Track <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          )}

          {errorBanner && (
            <div className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 flex items-center justify-between gap-2">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="font-semibold underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="flex-1 relative min-h-0 flex flex-col">
            <div
              ref={scrollRef}
              onScroll={handleChatScroll}
              className="flex-1 overflow-y-auto px-4 py-5 space-y-4"
            >
            {messages.length === 0 ? (
              <div className="max-w-xl mx-auto pt-8 sm:pt-14 text-center space-y-5">
                <div className="h-12 w-12 mx-auto rounded-2xl bg-orange-600 text-white flex items-center justify-center shadow-sm">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    Hey {user.name.split(" ")[0]}, what are you craving?
                  </h1>
                  <p className="text-sm text-slate-500">
                    Filtering for <strong>{DIET_LABELS[user.diet] ?? user.diet}</strong>{" "}
                    in <strong>{user.city}</strong>
                    {user.allergens.length > 0
                      ? ` · blocking ${user.allergens.join(", ")}`
                      : ""}
                    . Every dish is checked against your preferences automatically.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs font-medium text-slate-700 hover:border-orange-400 hover:bg-orange-50/40 transition cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <div className="pt-2 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Try a quick safety check
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {trapPrompts.map((trap) => (
                      <button
                        key={trap.label}
                        type="button"
                        onClick={() => void sendMessage(trap.prompt)}
                        className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 transition cursor-pointer"
                      >
                        {trap.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-2xl mx-auto space-y-4 pb-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex chat-enter ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-slate-900 text-white px-4 py-2.5 text-sm whitespace-pre-wrap">
                        {msg.content}
                      </div>
                    ) : (
                      <div className="w-full max-w-[92%] space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mb-0.5">
                          <Sparkles className="h-3 w-3 text-orange-600" />
                          Genie
                          {msg.content && (
                            <button
                              type="button"
                              onClick={() => speakText(msg.id, msg.content)}
                              title={speakingMsgId === msg.id ? "Stop speaking" : "Read aloud"}
                              className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 transition cursor-pointer ${
                                speakingMsgId === msg.id
                                  ? "bg-orange-50 text-orange-700 border border-orange-200"
                                  : "text-slate-400 hover:text-orange-600"
                              }`}
                            >
                              {speakingMsgId === msg.id ? (
                                <>
                                  <VoiceWave
                                    bars={3}
                                    colorClass="bg-orange-500"
                                    heightClass="h-3"
                                  />
                                  <span className="text-[10px] font-semibold">
                                    Speaking…
                                  </span>
                                  <VolumeX className="h-3 w-3" />
                                </>
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          {msg.metrics && (
                            <span
                              title={`Estimated cost: $${msg.metrics.estimated_cost_usd.toFixed(5)}`}
                              className="font-normal text-slate-400 inline-flex items-center gap-1 ml-1"
                            >
                              <Zap className="h-2.5 w-2.5" />
                              {(msg.metrics.total_latency_ms / 1000).toFixed(1)}s ·{" "}
                              {msg.metrics.total_tool_calls}{" "}
                              {msg.metrics.total_tool_calls === 1 ? "step" : "steps"}
                            </span>
                          )}
                        </div>

                        {msg.tools && msg.tools.length > 0 && (
                          <ToolCallTrace items={msg.tools} />
                        )}

                        {msg.content && (
                          <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-xs">
                            <ChatMarkdown content={msg.content} />
                          </div>
                        )}

                        {!msg.content && streaming && msg.id === messages[messages.length - 1]?.id && (
                          <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-600" />
                            Thinking...
                          </div>
                        )}

                        {msg.preview && (
                          <div className="chat-enter">
                            <ConfirmOrderCard
                              preview={msg.preview}
                              cartHash={cart?.cart_hash ?? null}
                              userDiet={user.diet}
                              userAllergens={user.allergens}
                              userBudget={user.defaultBudget}
                              onConfirm={handleConfirmCard}
                              onRefreshPreview={handlePreviewButton}
                              onDismiss={() =>
                                setMessages((prev) =>
                                  prev.map((m) =>
                                    m.id === msg.id ? { ...m, preview: undefined } : m
                                  )
                                )
                              }
                            />
                          </div>
                        )}

                        {msg.orderId && (
                          activeOrders[msg.orderId] ? (
                            <div className="chat-enter">
                              <OrderStatusStepper
                                order={activeOrders[msg.orderId]!}
                                compact
                                cancelling={cancellingOrderId === msg.orderId}
                                onCancel={handleCancelInlineOrder}
                              />
                            </div>
                          ) : (
                            <Link
                              href={`/orders/${msg.orderId}`}
                              className="chat-enter inline-flex items-center gap-1.5 mt-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-700 hover:bg-orange-100 transition"
                            >
                              Track order #{msg.orderId.slice(0, 8)}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          )
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            </div>

            {showJumpLatest && messages.length > 0 && (
              <button
                type="button"
                onClick={() => scrollToLatest("smooth")}
                className="chat-enter absolute bottom-3 left-1/2 -translate-x-1/2 z-10 rounded-full border border-slate-200 bg-white/95 backdrop-blur px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-md hover:bg-orange-50 hover:text-orange-700 hover:border-orange-200 transition cursor-pointer"
              >
                Jump to latest ↓
              </button>
            )}
          </div>

          {/* Mobile Sticky Cart Bar */}
          {cart && cart.item_count > 0 && (
            <div className="lg:hidden px-4 py-2 border-t border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setMobileCartOpen(true)}
                className="w-full rounded-xl bg-orange-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <ShoppingBag className="h-4 w-4" />
                  View Cart · {cart.item_count} item
                  {cart.item_count > 1 ? "s" : ""}
                </span>
                <span className="font-mono">₹{cart.total_amount}</span>
              </button>
            </div>
          )}

          {/* Composer (always pinned to viewport bottom) */}
          <div className="shrink-0 border-t border-slate-200 bg-white p-3 sm:p-4 space-y-2">
            {listening && (
              <div
                role="status"
                aria-live="polite"
                className="max-w-2xl mx-auto flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/80 px-3.5 py-2 text-xs text-red-900"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <VoiceWave bars={5} colorClass="bg-red-500" heightClass="h-4" />
                  <span className="font-semibold shrink-0">Listening…</span>
                  <span className="text-red-700/90 italic truncate">
                    {interimTranscript
                      ? `"${interimTranscript}"`
                      : "Speak your order now"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  className="shrink-0 rounded-lg bg-white border border-red-200 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 transition cursor-pointer"
                >
                  Stop
                </button>
              </div>
            )}
            {messages.length > 0 && !streaming && !listening && (
              <div className="max-w-2xl mx-auto flex flex-wrap items-center gap-1.5">
                {["Make it two", "Swap for something less spicy", "Show my cart", "Preview my order"].map(
                  (quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => void sendMessage(quick)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-orange-300 hover:text-orange-700 hover:bg-orange-50/50 transition cursor-pointer"
                    >
                      {quick}
                    </button>
                  )
                )}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (listening) {
                  recognitionRef.current?.stop();
                  setListening(false);
                  setInterimTranscript("");
                }
                void sendMessage();
              }}
              className="max-w-2xl mx-auto flex items-end gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  listening
                    ? "Listening... speak your order"
                    : "Ask Genie... e.g. 'make it two' or 'swap for something less spicy'"
                }
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
              {voiceSupported && !streaming && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  title={listening ? "Stop listening" : "Speak your order"}
                  className={`shrink-0 h-10 w-10 rounded-xl flex items-center justify-center transition cursor-pointer ${
                    listening
                      ? "bg-red-600 text-white animate-pulse"
                      : "border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-orange-600"
                  }`}
                >
                  {listening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              )}
              {streaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="shrink-0 h-10 w-10 rounded-xl bg-slate-800 text-white flex items-center justify-center hover:bg-slate-900 transition cursor-pointer"
                  title="Stop generating"
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="shrink-0 h-10 w-10 rounded-xl bg-orange-600 text-white flex items-center justify-center hover:bg-orange-700 disabled:opacity-40 transition cursor-pointer"
                  title="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </form>
          </div>
        </section>

        {/* Desktop Live Cart Panel */}
        <aside className="hidden lg:block w-[340px] shrink-0 h-full">
          <CartPanel
            cart={cart}
            userBudget={user.defaultBudget}
            loading={cartLoading}
            onUpdateQty={handleUpdateQty}
            onClear={handleClearCart}
            onPreview={handlePreviewButton}
          />
        </aside>

        {/* Mobile Cart Drawer */}
        {mobileCartOpen && (
          <div
            className="fixed inset-0 z-40 lg:hidden flex justify-end bg-black/40"
            onClick={() => setMobileCartOpen(false)}
          >
            <div
              className="w-full max-w-sm h-full bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <CartPanel
                cart={cart}
                userBudget={user.defaultBudget}
                loading={cartLoading}
                onUpdateQty={handleUpdateQty}
                onClear={handleClearCart}
                onPreview={handlePreviewButton}
                onCloseMobile={() => setMobileCartOpen(false)}
              />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
