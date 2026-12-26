"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Loader2, Package } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  ApiError,
  clearToken,
  getProfileApi,
  getToken,
  listOrdersApi,
} from "@/lib/api";
import type { OrderDetail, UserProfile } from "@/lib/types";

const STATUS_BADGE: Record<string, string> = {
  PLACED: "bg-blue-50 text-blue-700",
  ACCEPTED: "bg-indigo-50 text-indigo-700",
  PREPARING: "bg-amber-50 text-amber-800",
  OUT_FOR_DELIVERY: "bg-orange-50 text-orange-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-red-50 text-red-700",
};

const STATUS_LABEL: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export default function OrdersPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    void Promise.all([getProfileApi(), listOrdersApi()])
      .then(([profileRes, ordersRes]) => {
        setUser(profileRes.user);
        setOrders(ordersRes.orders);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          router.replace("/login");
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <AppShell user={user}>
      <div className="max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">Your Orders</h1>
          <Link
            href="/chat"
            className="text-xs font-semibold text-orange-600 hover:underline"
          >
            New order →
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
            <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
            <div className="h-12 w-12 mx-auto rounded-2xl bg-slate-100 flex items-center justify-center">
              <Package className="h-6 w-6 text-slate-400" />
            </div>
            <p className="text-sm font-medium text-slate-800">No orders yet</p>
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700"
            >
              Start ordering with Genie
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <Link
                key={order.order_id}
                href={`/orders/${order.order_id}`}
                className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-orange-300 transition shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-slate-900">
                      {order.restaurant.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mt-1">
                      #{order.order_id.slice(0, 8)} ·{" "}
                      {new Date(order.placed_at).toLocaleString()}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        STATUS_BADGE[order.status] ?? "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {STATUS_LABEL[order.status] ?? order.status}
                    </span>
                    <span className="font-mono text-sm font-semibold text-slate-900">
                      ₹{order.total_amount}
                    </span>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-end text-xs font-medium text-orange-600 gap-1">
                  View live status <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
