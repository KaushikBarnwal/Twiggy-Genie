"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, Play, ShieldAlert, Sparkles } from "lucide-react";
import {
  ApiError,
  createDemoSessionApi,
  getToken,
  loginApi,
  setToken,
} from "@/lib/api";
import type { Diet } from "@/lib/types";

const DEMO_PRESETS: Array<{
  id: string;
  label: string;
  sub: string;
  profile: { diet: Diet; allergens: string[]; city: string; budget: number };
}> = [
  {
    id: "blr-veg-peanut",
    label: "Bengaluru · Veg · No Peanut",
    sub: "Budget ₹500 — allergen guard demo",
    profile: { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 },
  },
  {
    id: "bom-jain",
    label: "Mumbai · Jain",
    sub: "Budget ₹450 — strict Jain filter",
    profile: { diet: "jain", allergens: [], city: "Mumbai", budget: 450 },
  },
  {
    id: "maa-nonveg-shellfish",
    label: "Chennai · Non-Veg · No Shellfish",
    sub: "Budget ₹600 — prawn curry trap",
    profile: { diet: "nonveg", allergens: ["shellfish"], city: "Chennai", budget: 600 },
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingId, setDemoLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getToken()) router.replace("/chat");
  }, [router]);

  const handleDemo = async (preset: (typeof DEMO_PRESETS)[number]) => {
    setError(null);
    setDemoLoadingId(preset.id);
    try {
      const res = await createDemoSessionApi(preset.profile);
      setToken(res.token);
      router.push("/chat");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not start demo session. Is the backend running?"
      );
      setDemoLoadingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginApi(email.trim(), password);
      setToken(res.token);
      router.push("/chat");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Invalid email or password."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-orange-50/70 to-slate-50">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="h-11 w-11 rounded-2xl bg-orange-600 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Log in to Twiggy Genie
          </h1>
          <p className="text-xs text-slate-500">
            Safe AI food ordering over the Twiggy MCP server
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60 transition cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Log in
          </button>
        </form>

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-slate-200" />
          <span className="mx-3 shrink text-[11px] font-medium uppercase tracking-wide text-slate-400">
            or try instant demo
          </span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <div className="space-y-2">
          {DEMO_PRESETS.map((preset) => {
            const loading = demoLoadingId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={submitting || demoLoadingId !== null}
                onClick={() => void handleDemo(preset)}
                className="w-full flex items-center justify-between gap-2 rounded-xl border border-orange-200 bg-orange-50/60 px-3 py-2.5 text-left hover:border-orange-400 hover:bg-orange-50 disabled:opacity-60 transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    {preset.profile.allergens.length > 0 && (
                      <ShieldAlert className="h-3.5 w-3.5 text-red-500 shrink-0" />
                    )}
                    <span className="truncate">{preset.label}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {preset.sub}
                  </div>
                </div>
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-orange-600 shrink-0" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                )}
              </button>
            );
          })}
          <p className="text-[11px] text-slate-400 text-center">
            Each click creates a fresh isolated user via <code className="font-mono">/api/eval/token</code>.
          </p>
        </div>

        <p className="text-center text-xs text-slate-500">
          New to Twiggy Genie?{" "}
          <Link
            href="/signup"
            className="font-semibold text-orange-600 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
