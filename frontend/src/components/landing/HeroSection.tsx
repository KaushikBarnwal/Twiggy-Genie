"use client";

import Link from "next/link";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ArrowRight, CheckCircle2, MapPin, ShieldCheck } from "lucide-react";
import { REPO_URL } from "./LandingNav";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px] opacity-55"
      />
      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-10">
        {/* Left copy */}
        <div className="lg:col-span-6">
          <VStack gap={5} hAlign="start">
            <Badge
              variant="orange"
              label="India AI Open · Round 2 · AI Engineer (Build)"
            />

            <Heading level={1} type="display-2" textWrap="balance">
              Order food from any AI assistant—safely, every time.
            </Heading>

            <Text
              type="large"
              color="secondary"
              textWrap="pretty"
              className="max-w-xl"
            >
              Twiggy Genie pairs a streaming web assistant with an open MCP
              server. Diet rules, allergies, budgets, and order confirmations
              are enforced in code—not just hoped for in a prompt.
            </Text>

            <HStack gap={3} wrap="wrap">
              <Button
                label="Launch Demo"
                variant="primary"
                size="lg"
                href="/login"
                as={Link}
                endContent={<ArrowRight className="h-4 w-4" />}
              />
              <Button
                label="View Code"
                variant="secondary"
                size="lg"
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                icon={<GitHubIcon className="h-4 w-4" />}
              />
            </HStack>

            <HStack gap={4} wrap="wrap" className="pt-1">
              <HStack gap={1.5} vAlign="center">
                <StatusDot variant="success" label="0 safety violations" />
                <Text type="supporting" color="secondary">
                  0 safety violations (25-intent eval)
                </Text>
              </HStack>
              <HStack gap={1.5} vAlign="center">
                <StatusDot variant="neutral" label="Dataset size" />
                <Text type="supporting" color="secondary">
                  120 restaurants · 3,000 dishes
                </Text>
              </HStack>
              <HStack gap={1.5} vAlign="center">
                <StatusDot variant="accent" label="Cities" />
                <Text type="supporting" color="secondary">
                  6 Indian cities
                </Text>
              </HStack>
            </HStack>
          </VStack>
        </div>

        {/* Right Astryx-elevated product preview card */}
        <div className="lg:col-span-6">
          <Card elevation="med" padding={0} variant="default">
            {/* Mock window header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-4 py-3">
              <HStack gap={2} vAlign="center">
                <img
                  src="/logo.svg"
                  alt=""
                  width={22}
                  height={22}
                  className="h-5.5 w-5.5 rounded"
                />
                <Text size="xsm" weight="semibold" color="primary">
                  Twiggy Genie
                </Text>
                <HStack gap={1} vAlign="center" className="ml-1">
                  <StatusDot
                    variant="success"
                    isPulsing
                    label="Live preview"
                  />
                  <Text size="2xs" color="secondary">
                    Live
                  </Text>
                </HStack>
              </HStack>
              <HStack gap={1.5}>
                <Badge variant="gray" label="Bengaluru" />
                <Badge variant="green" label="Veg" />
                <Badge variant="red" label="No Peanut" />
              </HStack>
            </div>

            {/* Conversation preview */}
            <div className="p-4 sm:p-5">
              <VStack gap={3}>
                <div className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-slate-900 px-3.5 py-2.5 text-xs leading-relaxed text-white">
                    Order something spicy under ₹300 that arrives in 30 mins, no
                    peanuts.
                  </div>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900 flex items-center justify-between gap-2">
                  <span className="font-medium">
                    3 steps · Found restaurants, checked menu, prepared summary
                  </span>
                  <span className="font-mono text-emerald-700 shrink-0">
                    ✓ ✓ ✓
                  </span>
                </div>

                {/* Nested preview card */}
                <Card elevation="low" padding={4} variant="default">
                  <VStack gap={3}>
                    <HStack hAlign="between" vAlign="center">
                      <HStack gap={1.5} vAlign="center">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        <Text size="sm" weight="semibold">
                          Order Preview
                        </Text>
                      </HStack>
                      <Badge variant="neutral" label="4:52 left" />
                    </HStack>

                    <Divider />

                    <HStack hAlign="between" vAlign="center">
                      <Text size="xsm" color="primary">
                        <strong>1×</strong> Schezwan Fried Rice (Veg)
                      </Text>
                      <Text size="xsm" weight="semibold" hasTabularNumbers>
                        ₹228
                      </Text>
                    </HStack>

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-[11px]">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        Diet: Veg
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        Allergens: Safe
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        Budget: ₹228 ≤ ₹300
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        Open · 27 min ETA
                      </span>
                    </div>

                    <HStack hAlign="between" vAlign="center">
                      <HStack gap={1} vAlign="center">
                        <MapPin className="h-3.5 w-3.5 text-orange-600" />
                        <Text size="2xs" color="secondary">
                          Indiranagar, Bengaluru
                        </Text>
                      </HStack>
                      <span className="rounded-lg bg-orange-600 px-3 py-1.5 text-[11px] font-semibold text-white">
                        Confirm · ₹228
                      </span>
                    </HStack>
                  </VStack>
                </Card>
              </VStack>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
