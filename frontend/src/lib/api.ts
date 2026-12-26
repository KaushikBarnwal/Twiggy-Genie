import type {
  CartView,
  Diet,
  OrderDetail,
  OrderPreview,
  TurnMetrics,
  UserProfile,
} from "./types";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:4000";

const TOKEN_KEY = "twiggy_genie_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      typeof data.code === "string" ? data.code : "REQUEST_FAILED",
      typeof data.message === "string" ? data.message : `Request failed (${res.status})`,
      res.status,
      data.details
    );
  }
  return data as T;
}

export async function loginApi(email: string, password: string) {
  return apiFetch<{ ok: true; user: UserProfile; token: string }>(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }
  );
}

export async function createDemoSessionApi(profile: {
  diet: Diet;
  allergens: string[];
  city: string;
  budget: number;
}) {
  return apiFetch<{ token: string; user: { id: string } }>("/api/eval/token", {
    method: "POST",
    body: JSON.stringify(profile),
  });
}

export async function signupApi(input: {
  name: string;
  email: string;
  password: string;
}) {
  return apiFetch<{ ok: true; user: UserProfile; token: string }>(
    "/api/auth/signup",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export async function getProfileApi() {
  return apiFetch<{ ok: true; user: UserProfile }>("/api/profile");
}

export async function updateProfileApi(input: {
  name?: string;
  city?: string;
  address?: string;
  diet?: Diet;
  allergens?: string[];
  default_budget?: number;
}) {
  return apiFetch<{ ok: true; user: UserProfile }>("/api/profile", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function getCartApi() {
  return apiFetch<{ ok: true; cart: CartView }>("/api/cart");
}

export async function updateCartItemApi(dishId: string, quantity: number) {
  return apiFetch<{ ok: true; cart: CartView }>(
    `/api/cart/items/${encodeURIComponent(dishId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    }
  );
}

export async function clearCartApi() {
  return apiFetch<{ ok: true; cart: CartView }>("/api/cart", {
    method: "DELETE",
  });
}

export async function previewOrderApi() {
  return apiFetch<{ ok: true; preview: OrderPreview }>("/api/orders/preview", {
    method: "POST",
  });
}

export async function placeOrderApi(
  confirmationId: string,
  acknowledgeHighValue = false
) {
  return apiFetch<{
    ok: true;
    order: { order_id: string; status: string; total_amount: number };
  }>("/api/orders", {
    method: "POST",
    body: JSON.stringify({
      confirmation_id: confirmationId,
      acknowledge_high_value: acknowledgeHighValue,
    }),
  });
}

export async function listOrdersApi() {
  return apiFetch<{ ok: true; orders: OrderDetail[] }>("/api/orders");
}

export async function getOrderApi(orderId: string) {
  return apiFetch<{ ok: true; order: OrderDetail }>(
    `/api/orders/${encodeURIComponent(orderId)}`
  );
}

export async function cancelOrderApi(orderId: string) {
  return apiFetch<{ ok: true; order: OrderDetail }>(
    `/api/orders/${encodeURIComponent(orderId)}/cancel`,
    { method: "POST" }
  );
}

export type ChatStreamEvent =
  | { type: "text-delta"; text: string }
  | { type: "tool-call"; toolCallId: string; name: string; input: unknown }
  | {
      type: "tool-result";
      toolCallId: string;
      name: string;
      ok: boolean;
      latency_ms: number | null;
      error_code: string | null;
      output: unknown;
    }
  | { type: "done"; text: string; metrics: TurnMetrics }
  | { type: "error"; message: string };

export async function streamChatApi(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  onEvent: (event: ChatStreamEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const token = getToken();
  const res = await fetch(`${API_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ messages }),
    signal,
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };
    throw new ApiError(
      err.code ?? "CHAT_FAILED",
      err.message ?? `Chat request failed (${res.status})`,
      res.status
    );
  }

  if (!res.body) {
    throw new ApiError("NO_STREAM", "Server did not return a stream.", 500);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processChunk = (chunk: string) => {
    const line = chunk
      .replace(/\r/g, "")
      .split("\n")
      .find((l) => l.startsWith("data: "));
    if (!line) return;
    const jsonStr = line.slice(6).trim();
    if (!jsonStr) return;
    try {
      onEvent(JSON.parse(jsonStr) as ChatStreamEvent);
    } catch {
      // Ignore malformed SSE fragments
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      buffer += decoder.decode();
      if (buffer.trim()) processChunk(buffer);
      break;
    }
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split(/\r?\n\r?\n/);
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      processChunk(chunk);
    }
  }
}

export function subscribeOrderStream(
  orderId: string,
  onOrder: (order: OrderDetail) => void,
  onError?: () => void
): () => void {
  const token = getToken();
  const controller = new AbortController();

  void (async () => {
    try {
      const res = await fetch(
        `${API_URL}/api/orders/${encodeURIComponent(orderId)}/stream`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        }
      );
      if (!res.ok || !res.body) {
        onError?.();
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const processChunk = (chunk: string) => {
        const line = chunk
          .replace(/\r/g, "")
          .split("\n")
          .find((l) => l.startsWith("data: "));
        if (!line) return;
        try {
          onOrder(JSON.parse(line.slice(6)) as OrderDetail);
        } catch {
          // ignore
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          if (buffer.trim()) processChunk(buffer);
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split(/\r?\n\r?\n/);
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          processChunk(chunk);
        }
      }
    } catch {
      if (!controller.signal.aborted) {
        onError?.();
      }
    }
  })();

  return () => controller.abort();
}
