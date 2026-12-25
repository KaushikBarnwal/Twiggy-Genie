"use client";

import Link from "next/link";
import { CheckCircle2, Circle, MapPin, XCircle } from "lucide-react";
import type { OrderDetail, OrderStatus } from "@/lib/types";

const LABELS: Record<OrderStatus, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

interface OrderStatusStepperProps {
  order: OrderDetail;
  compact?: boolean;
}

export function OrderStatusStepper({ order, compact }: OrderStatusStepperProps) {
  const isCancelled = order.status === "CANCELLED";
  const currentIdx = order.timeline.indexOf(order.status);

  return (
    <div
      className={`rounded-2xl border bg-white shadow-sm ${
        compact ? "p-3.5 mt-2" : "p-5"
      } ${isCancelled ? "border-red-200" : "border-slate-200"}`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <div className="text-sm font-semibold text-slate-900">
            {order.restaurant.name}
          </div>
          <div className="text-xs text-slate-500 font-mono">
            #{order.order_id.slice(0, 8)} · ₹{order.total_amount} · ETA ~
            {order.eta_minutes} min
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
            isCancelled
              ? "bg-red-50 text-red-700"
              : order.status === "DELIVERED"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-orange-50 text-orange-700"
          }`}
        >
          {isCancelled ? (
            <XCircle className="h-3.5 w-3.5" />
          ) : (
            <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
          )}
          {LABELS[order.status]}
        </span>
      </div>

      {!isCancelled ? (
        <div className="grid grid-cols-5 gap-1.5">
          {order.timeline.map((step, idx) => {
            const done = idx <= currentIdx;
            const active = idx === currentIdx;
            return (
              <div key={step} className="flex flex-col items-center text-center gap-1">
                <div
                  className={`h-1.5 w-full rounded-full transition-colors ${
                    done ? "bg-orange-500" : "bg-slate-200"
                  }`}
                />
                <div
                  className={`flex items-center gap-0.5 text-[10px] leading-tight font-medium ${
                    active
                      ? "text-orange-700 font-semibold"
                      : done
                      ? "text-slate-700"
                      : "text-slate-400"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-3 w-3 text-orange-600 hidden sm:inline shrink-0" />
                  ) : (
                    <Circle className="h-3 w-3 text-slate-300 hidden sm:inline shrink-0" />
                  )}
                  <span className="truncate">{LABELS[step]}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-red-700">
          This order was cancelled
          {order.cancelled_at
            ? ` at ${new Date(order.cancelled_at).toLocaleTimeString()}`
            : ""}
          .
        </p>
      )}
      {compact && (
        <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-end gap-3 text-[11px] font-semibold">
          <Link
            href={`/orders/${order.order_id}`}
            className="inline-flex items-center gap-1 text-orange-600 hover:underline"
          >
            <MapPin className="h-3 w-3" /> Track on live map →
          </Link>
        </div>
      )}
    </div>
  );
}
