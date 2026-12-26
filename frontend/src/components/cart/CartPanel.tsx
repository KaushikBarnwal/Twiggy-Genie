"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import type { CartView } from "@/lib/types";

interface CartPanelProps {
  cart: CartView | null;
  userBudget: number;
  loading?: boolean;
  onUpdateQty: (dishId: string, quantity: number) => Promise<void>;
  onClear: () => Promise<void>;
  onPreview: () => Promise<void>;
  onCloseMobile?: () => void;
}

const VEG_DOT = {
  veg: "border-emerald-600 text-emerald-600",
  egg: "border-amber-500 text-amber-500",
  nonveg: "border-rose-600 text-rose-600",
};

export function CartPanel({
  cart,
  userBudget,
  loading,
  onUpdateQty,
  onClear,
  onPreview,
  onCloseMobile,
}: CartPanelProps) {
  const [busyDishId, setBusyDishId] = useState<string | null>(null);
  const isEmpty = !cart || cart.items.length === 0;
  const pct = Math.min(
    100,
    cart ? Math.round((cart.total_amount / Math.max(userBudget, 1)) * 100) : 0
  );

  const handleQty = async (dishId: string, nextQty: number) => {
    if (busyDishId !== null) return;
    setBusyDishId(dishId);
    try {
      await onUpdateQty(dishId, nextQty);
    } finally {
      setBusyDishId(null);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white border-l border-slate-200">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
          <ShoppingBag className="h-4 w-4 text-orange-600" />
          Live Cart
          {cart && cart.item_count > 0 && (
            <span className="rounded-full bg-orange-100 text-orange-700 px-2 py-0.5 text-xs font-medium">
              {cart.item_count}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {!isEmpty && (
            <button
              type="button"
              onClick={onClear}
              title="Clear cart"
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-600 transition cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close cart"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex-1 p-4 space-y-3">
          <div className="h-4 w-2/3 rounded bg-slate-100 animate-pulse" />
          <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
        </div>
      ) : isEmpty ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
            <ShoppingBag className="h-6 w-6 text-slate-400" />
          </div>
          <p className="text-sm font-medium text-slate-700">Your cart is empty</p>
          <p className="text-xs mt-1">
            Ask Genie to find dishes matching your diet & budget.
          </p>
        </div>
      ) : (
        <>
          {cart.restaurant && (
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {cart.restaurant.name}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                  <Clock className="h-3 w-3" />~{cart.restaurant.eta_minutes} min
                  <span>·</span>
                  <span>{cart.restaurant.distance_km} km</span>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  cart.restaurant.is_open
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {cart.restaurant.is_open ? "Open" : "Closed"}
              </span>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {cart.items.map((item) => (
              <div
                key={item.dish_id}
                className="rounded-xl border border-slate-200 p-2.5 flex items-start justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-3 w-3 rounded-sm border flex items-center justify-center shrink-0 ${
                        VEG_DOT[item.veg_type]
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    </span>
                    <span className="text-xs font-medium text-slate-900 truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    ₹{item.unit_price} each · Line ₹{item.line_total}
                  </div>
                </div>

                <div className="flex items-center gap-1 border border-slate-200 rounded-lg bg-slate-50 shrink-0">
                  <button
                    type="button"
                    disabled={busyDishId !== null}
                    onClick={() => void handleQty(item.dish_id, item.quantity - 1)}
                    className="p-1 text-slate-600 hover:text-orange-600 disabled:opacity-40 cursor-pointer"
                    aria-label={`Decrease quantity of ${item.name}`}
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-5 text-center text-xs font-semibold">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    disabled={busyDishId !== null}
                    onClick={() => void handleQty(item.dish_id, item.quantity + 1)}
                    className="p-1 text-slate-600 hover:text-orange-600 disabled:opacity-40 cursor-pointer"
                    aria-label={`Increase quantity of ${item.name}`}
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/70">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600">Budget (₹{userBudget})</span>
                <span
                  className={
                    cart.budget_warning
                      ? "font-semibold text-amber-700"
                      : "text-emerald-700 font-medium"
                  }
                >
                  {cart.budget_warning
                    ? `₹${cart.over_budget_by} over`
                    : `₹${Math.max(0, userBudget - cart.total_amount)} left`}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    cart.requires_high_value_ack
                      ? "bg-red-500"
                      : cart.budget_warning
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {cart.requires_high_value_ack && (
              <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                Above ₹2,000 — requires extra confirmation.
              </div>
            )}

            <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
              <span>Subtotal</span>
              <span className="font-mono">₹{cart.total_amount}</span>
            </div>

            <button
              type="button"
              onClick={onPreview}
              disabled={!cart.restaurant?.is_open}
              className="w-full rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50 transition cursor-pointer"
            >
              Preview Order
            </button>
          </div>
        </>
      )}
    </div>
  );
}
