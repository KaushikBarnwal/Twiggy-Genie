"use client";

import { useState } from "react";
import { Check, Loader2, ShieldAlert } from "lucide-react";
import {
  ALLERGEN_OPTIONS,
  DIET_OPTIONS,
  SUPPORTED_CITIES,
  type Diet,
  type UserProfile,
} from "@/lib/types";
import { ApiError, updateProfileApi } from "@/lib/api";

interface ProfileFormProps {
  initialUser: UserProfile;
  submitLabel: string;
  onSaved: (user: UserProfile) => void;
  showCartWarning?: boolean;
}

export function ProfileForm({
  initialUser,
  submitLabel,
  onSaved,
  showCartWarning,
}: ProfileFormProps) {
  const [name, setName] = useState(initialUser.name);
  const [city, setCity] = useState(initialUser.city);
  const [address, setAddress] = useState(initialUser.address);
  const [diet, setDiet] = useState<Diet>(initialUser.diet);
  const [allergens, setAllergens] = useState<string[]>(initialUser.allergens);
  const [budget, setBudget] = useState(String(initialUser.defaultBudget));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const toggleAllergen = (id: string) => {
    setSavedToast(false);
    setAllergens((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedToast(false);

    const parsedBudget = Number(budget);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 50) {
      setError("Default budget must be at least ₹50.");
      return;
    }

    setSaving(true);
    try {
      const res = await updateProfileApi({
        name: name.trim(),
        city,
        address: address.trim(),
        diet,
        allergens,
        default_budget: Math.round(parsedBudget),
      });
      setSavedToast(true);
      onSaved(res.user);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save profile."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {showCartWarning && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Updating your diet or allergens immediately applies to every future
            cart add, preview, and order check.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {savedToast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          <Check className="h-4 w-4" />
          Profile updated successfully.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSavedToast(false);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-700">City</span>
          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setSavedToast(false);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          >
            {SUPPORTED_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-sm font-medium text-slate-700">
            Delivery address
          </span>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setSavedToast(false);
            }}
            placeholder="Street, area, landmark"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-700">
            Default budget (₹)
          </span>
          <input
            type="number"
            min={50}
            max={100000}
            required
            value={budget}
            onChange={(e) => {
              setBudget(e.target.value);
              setSavedToast(false);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </label>
      </div>

      <div className="space-y-2">
        <span className="text-sm font-medium text-slate-700">
          Diet preference (enforced in code)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {DIET_OPTIONS.map((opt) => {
            const active = diet === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setDiet(opt.id);
                  setSavedToast(false);
                }}
                className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                  active
                    ? "border-orange-500 bg-orange-50 ring-2 ring-orange-500/15"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center gap-2 font-medium text-sm text-slate-900">
                  <span className={`h-2.5 w-2.5 rounded-full ${opt.dotColor}`} />
                  {opt.label}
                </div>
                <p className="text-xs text-slate-500 mt-1">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-sm font-medium text-slate-700">
          Allergens to block (hard guardrail)
        </span>
        <div className="flex flex-wrap gap-2">
          {ALLERGEN_OPTIONS.map((a) => {
            const selected = allergens.includes(a.id);
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => toggleAllergen(a.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                  selected
                    ? "border-red-400 bg-red-50 text-red-700"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                {selected && <ShieldAlert className="h-3 w-3" />}
                {a.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">
          Any dish containing a selected allergen is blocked at the API and MCP
          tool level.
        </p>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60 transition cursor-pointer"
      >
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {submitLabel}
      </button>
    </form>
  );
}
