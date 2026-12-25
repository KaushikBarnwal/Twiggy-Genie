"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, Loader2, MapPin, Radio } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LiveDeliveryMap } from "@/components/order/LiveDeliveryMap";
import { OrderStatusStepper } from "@/components/order/OrderStatusStepper";
import {
  ApiError,
  cancelOrderApi,
  clearToken,
  getOrderApi,
  getProfileApi,
  getToken,
  subscribeOrderStream,
} from "@/lib/api";
import type { OrderDetail, UserProfile } from "@/lib/types";

export default function OrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
        </div>
      }
    >
      <OrderDetailContent />
    </Suspense>
  );
}

function OrderDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params?.id;

  const [user, setUser] = useState<UserProfile | null>(null);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    if (!orderId) return;

    let unsubscribe: (() => void) | undefined;

    void Promise.allSettled([getProfileApi(), getOrderApi(orderId)]).then(
      ([profileRes, orderRes]) => {
        if (profileRes.status === "rejected") {
          clearToken();
          router.replace("/login");
          return;
        }
        setUser(profileRes.value.user);

        if (orderRes.status === "rejected") {
          const err = orderRes.reason;
          if (err instanceof ApiError && err.status === 401) {
            clearToken();
            router.replace("/login");
          } else {
            setNotFound(true);
          }
          return;
        }

        const loadedOrder = orderRes.value.order;
        setOrder(loadedOrder);
        if (
          loadedOrder.status !== "DELIVERED" &&
          loadedOrder.status !== "CANCELLED"
        ) {
          setLiveConnected(true);
          unsubscribe = subscribeOrderStream(
            orderId,
            (updated) => {
              setOrder(updated);
              if (
                updated.status === "DELIVERED" ||
                updated.status === "CANCELLED"
              ) {
                setLiveConnected(false);
              }
            },
            () => setLiveConnected(false)
          );
        }
      }
    );

    return () => {
      unsubscribe?.();
    };
  }, [orderId, router]);

  const handleCancel = async () => {
    if (!order) return;
    setError(null);
    setCancelling(true);
    try {
      const res = await cancelOrderApi(order.order_id);
      setOrder(res.order);
      setLiveConnected(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not cancel order."
      );
    } finally {
      setCancelling(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <AppShell user={user}>
      <div className="max-w-2xl w-full mx-auto p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> Back to orders
          </Link>
          {liveConnected && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              <Radio className="h-3 w-3 animate-pulse" /> Live SSE
            </span>
          )}
        </div>

        {notFound ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
            <h1 className="text-lg font-bold text-slate-900">Order not found</h1>
            <p className="text-xs text-slate-500">
              This order does not exist or belongs to another account.
            </p>
            <Link
              href="/orders"
              className="inline-block mt-2 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Go to Orders
            </Link>
          </div>
        ) : !order ? (
          <div className="h-48 rounded-2xl bg-slate-200/70 animate-pulse" />
        ) : (
          <>
            <OrderStatusStepper order={order} />
            <LiveDeliveryMap order={order} />
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">Receipt</h2>
              <ul className="space-y-1.5 text-xs text-slate-700 border-b border-slate-100 pb-3">
                {order.items.map((item) => (
                  <li
                    key={item.dish_id}
                    className="flex items-center justify-between"
                  >
                    <span>
                      <span className="font-semibold">{item.quantity}×</span>{" "}
                      {item.name}
                    </span>
                    <span className="font-mono">₹{item.line_total}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between text-sm font-bold text-slate-900">
                <span>Total</span>
                <span className="font-mono">₹{order.total_amount}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                {order.delivery_address}
              </div>

              {order.cancellable && (
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 transition cursor-pointer"
                >
                  {cancelling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Cancel Order
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
