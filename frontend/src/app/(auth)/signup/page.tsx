"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ApiError, getToken, setToken, signupApi } from "@/lib/api";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getToken()) router.replace("/chat");
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await signupApi({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setToken(res.token);
      router.push("/onboarding");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not create account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-orange-50/70 to-slate-50">
      <Card width="100%" maxWidth={400} padding={6} elevation="med">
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
              Create your account
            </Heading>
            <Text type="supporting" color="secondary" justify="center">
              Next, tell us your diet, allergies, city, and budget.
            </Text>
          </VStack>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </label>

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
              <span className="text-xs font-medium text-slate-700">
                Password (min 8 chars)
              </span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </label>

            <Button
              label="Create account"
              type="submit"
              variant="primary"
              width="100%"
              isLoading={submitting}
            />
          </form>

          <HStack gap={1} hAlign="center" vAlign="center">
            <Text size="2xs" color="secondary">
              Already have an account?
            </Text>
            <Link
              href="/login"
              className="text-xs font-semibold text-orange-600 hover:underline"
            >
              Log in
            </Link>
          </HStack>
        </VStack>
      </Card>
    </div>
  );
}
