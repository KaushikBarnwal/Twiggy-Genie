"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import type { OrderPreview } from "@/lib/types";

interface ConfirmOrderCardProps {
  preview: OrderPreview;
  cartHash: string | null;
  userDiet?: string;
  userAllergens?: string[];
  userBudget?: number;
  onConfirm: (confirmationId: string, acknowledgeHighValue: boolean) => Promise<void>;
  onRefreshPreview: () => Promise<void>;
  onDismiss?: () => void;
}

export function ConfirmOrderCard({
  preview,
  cartHash,
  userDiet,
  userAllergens,
  userBudget,
  onConfirm,
  onRefreshPreview,
  onDismiss,
}: ConfirmOrderCardProps) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor((new Date(preview.expires_at).getTime() - Date.now()) / 1000))
  );
  const [highValueChecked, setHighValueChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialHash] = useState(cartHash);

  useEffect(() => {
    const id = setInterval(() => {
      const next = Math.max(
        0,
        Math.floor((new Date(preview.expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(next);
    }, 1000);
    return () => clearInterval(id);
  }, [preview.expires_at]);

  const expired = secondsLeft === 0;
  const cartChanged =
    initialHash !== null && cartHash !== null && initialHash !== cartHash;
  const invalid = expired || cartChanged;

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(
        preview.confirmation_id,
        preview.requires_high_value_ack ? highValueChecked : false
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`mt-2 rounded-2xl border p-4 shadow-sm ${
        invalid
          ? "border-slate-300 bg-slate-100 opacity-85"
          : preview.requires_high_value_ack
          ? "border-amber-300 bg-amber-50/70"
          : "border-emerald-200 bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Order Preview
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            {preview.restaurant?.name ?? "Restaurant"} · ETA ~{preview.eta_minutes} min
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-mono font-medium ${
            invalid
              ? "bg-slate-200 text-slate-700"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          <Clock className="h-3 w-3" />
          {expired ? "Expired" : `${mins}:${secs}`}
        </span>
      </div>

      <ul className="py-2.5 space-y-1.5 text-xs text-slate-800 border-b border-slate-200/80">
        {preview.items.map((item) => (
          <li key={item.dish_id} className="flex items-center justify-between gap-2">
            <span>
              <span className="font-semibold">{item.quantity}×</span> {item.name}
            </span>
            <span className="font-mono">₹{item.line_total}</span>
          </li>
        ))}
      </ul>

      <div className="pt-2.5 space-y-2">
        <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
          <span>Total</span>
          <span className="font-mono">₹{preview.total_amount}</span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
          <span className="truncate">{preview.delivery_address}</span>
        </div>

        {/* 4-Check Server Guardrail Verification Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 text-[11px]">
          <div className="flex items-start gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-semibold text-slate-800 capitalize">
                Diet: {userDiet ?? "Verified"}
              </span>
              <span className="text-slate-500 block leading-tight">
                Every dish fits
              </span>
            </div>
          </div>

          <div className="flex items-start gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-semibold text-slate-800">
                Allergens:{" "}
                {userAllergens && userAllergens.length > 0
                  ? `no ${userAllergens.join(", ")}`
                  : "none blocked"}
              </span>
              <span className="text-slate-500 block leading-tight">
                Verified in code
              </span>
            </div>
          </div>

          <div className="flex items-start gap-1.5">
            {preview.budget_warning ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <span
                className={`font-semibold ${
                  preview.budget_warning ? "text-amber-800" : "text-slate-800"
                }`}
              >
                Budget: {userBudget ? `₹${userBudget}` : "Check"}
              </span>
              <span className="text-slate-500 block leading-tight">
                {preview.budget_warning
                  ? `₹${preview.over_budget_by} over default`
                  : `Total ₹${preview.total_amount} fits`}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-1.5">
            {preview.restaurant?.is_open === false ? (
              <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <span
                className={`font-semibold ${
                  preview.restaurant?.is_open === false
                    ? "text-red-700"
                    : "text-slate-800"
                }`}
              >
                Restaurant & dishes
              </span>
              <span className="text-slate-500 block leading-tight">
                {preview.restaurant?.is_open === false
                  ? "Currently closed"
                  : "Open and available"}
              </span>
            </div>
          </div>
        </div>

        {preview.requires_high_value_ack && !invalid && (
          <div className="rounded-xl border border-amber-300 bg-amber-100/70 p-2.5 space-y-2">
            <div className="flex items-start gap-2 text-xs text-amber-950 font-medium">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                High-value order: total ₹{preview.total_amount} exceeds ₹
                {preview.high_value_threshold}. Explicit confirmation is required.
              </span>
            </div>
            <label className="flex items-center gap-2 text-xs text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={highValueChecked}
                onChange={(e) => setHighValueChecked(e.target.checked)}
                className="rounded border-amber-500 text-orange-600 focus:ring-orange-500"
              />
              Yes, I confirm placing this order above ₹
              {preview.high_value_threshold}.
            </label>
          </div>
        )}

        {invalid && (
          <div className="rounded-lg bg-slate-200 px-2.5 py-1.5 text-xs text-slate-700">
            {cartChanged
              ? "Your cart changed after preview. Refresh to get a new confirmation."
              : "Preview expired. Refresh to generate a fresh confirmation ID."}
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          {invalid ? (
            <button
              type="button"
              onClick={onRefreshPreview}
              className="flex-1 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-900 transition cursor-pointer"
            >
              Refresh Preview
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={
                submitting ||
                (preview.requires_high_value_ack && !highValueChecked)
              }
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Confirm Order (₹{preview.total_amount})
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
