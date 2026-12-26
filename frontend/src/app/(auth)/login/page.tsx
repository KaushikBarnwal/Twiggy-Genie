"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Loader2, Play, ShieldAlert } from "lucide-react";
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
    sub: "Budget ₹500 · Avoids peanuts",
    profile: { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 },
  },
  {
    id: "bom-jain",
    label: "Mumbai · Jain",
    sub: "Budget ₹450 · Jain-friendly only",
    profile: { diet: "jain", allergens: [], city: "Mumbai", budget: 450 },
  },
  {
    id: "maa-nonveg-shellfish",
    label: "Chennai · Non-Veg · No Shellfish",
    sub: "Budget ₹600 · Avoids shellfish",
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
          : "Could not start the demo right now. Please try again in a moment."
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
      <Card width="100%" maxWidth={410} padding={6} elevation="med">
        <VStack gap={5}>
          <VStack gap={2} hAlign="center" className="text-center">
            <Link href="/">
              <img
                src="/logo.svg"
                alt="Twiggy Genie"
                width={44}
                height={44}
                className="h-11 w-11 rounded-2xl shadow-sm"
              />
            </Link>
            <Heading level={1} justify="center">
              Log in to Twiggy Genie
            </Heading>
            <Text type="supporting" color="secondary" justify="center">
              Your smart food ordering assistant — safe, fast, and personalized.
            </Text>
          </VStack>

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
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </label>

            <Button
              label="Log in"
              type="submit"
              variant="primary"
              width="100%"
              isLoading={submitting}
              isDisabled={demoLoadingId !== null}
            />
          </form>

          <Divider label="or try instant demo" />

          <VStack gap={2}>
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
            <Text size="2xs" color="secondary" justify="center" display="block">
              Each demo starts fresh with its own preferences and cart.
            </Text>
          </VStack>

          <HStack gap={1} hAlign="center" vAlign="center">
            <Text size="2xs" color="secondary">
              New to Twiggy Genie?
            </Text>
            <Link
              href="/signup"
              className="text-xs font-semibold text-orange-600 hover:underline"
            >
              Create an account
            </Link>
          </HStack>

          <div className="flex justify-center">
            <Badge variant="gray" label="No real payments · Demo mode" />
          </div>
        </VStack>
      </Card>
    </div>
  );
}
