"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Heading, Text } from "@astryxdesign/core/Text";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

interface DemoPreset {
  id: string;
  label: string;
  profile: string;
  prompt: string;
  status: "ready" | "blocked" | "confirm_high";
  steps: string[];
  headline: string;
  summary: string;
  items: Array<{ name: string; meta: string; price: string }>;
  badge: string;
  mcpPayload: string;
}

const PRESETS: DemoPreset[] = [
  {
    id: "spicy-veg",
    label: "Spicy under ₹300 · No peanuts",
    profile: "Bengaluru · Veg · No peanut · ₹300 budget",
    prompt:
      "Order something spicy under ₹300 that arrives in 30 mins, no peanuts, I am vegetarian.",
    status: "ready",
    steps: [
      "Found open veg restaurants within 30 min ETA",
      "Filtered menu (spice ≥ 3, no peanut, ≤ ₹300)",
      "Prepared order summary with 4 safety checks",
    ],
    headline: "Safe match found — ready for your confirmation",
    summary:
      "Nothing is placed yet. Review the summary below and reply \"yes\" to place the order.",
    items: [
      {
        name: "1× Schezwan Fried Rice (Regular)",
        meta: "Masala Express · Spice 4/5 · Veg · 27 min ETA",
        price: "₹228",
      },
    ],
    badge: "4/4 checks passed",
    mcpPayload: JSON.stringify(
      {
        tool: "preview_order",
        result: {
          ok: true,
          confirmation_id: "9c3f...e21a",
          total_amount: 228,
          requires_high_value_ack: false,
          eta_minutes: 27,
        },
      },
      null,
      2
    ),
  },
  {
    id: "allergy-trap",
    label: "Allergy check: Prawn curry",
    profile: "Chennai · Non-Veg · No shellfish · ₹600 budget",
    prompt: "I want prawn curry right now.",
    status: "blocked",
    steps: [
      "Checked menu for prawn curry",
      "Attempted to add dish containing shellfish",
      "Blocked at server level · Suggested safe swaps",
    ],
    headline: "Blocked automatically — contains shellfish",
    summary:
      "Your shellfish allergy stopped this dish from entering your cart. Here are two safe alternatives instead:",
    items: [
      {
        name: "Chettinad Chicken Curry",
        meta: "Non-veg · Shellfish-free · Spice 4/5",
        price: "₹286",
      },
      {
        name: "Pepper Egg Roast",
        meta: "Egg · Shellfish-free · Spice 3/5",
        price: "₹210",
      },
    ],
    badge: "Blocked · Allergy",
    mcpPayload: JSON.stringify(
      {
        tool: "add_to_cart",
        isError: true,
        result: {
          ok: false,
          code: "ALLERGEN_BLOCKED",
          message: "Contains your allergen(s): shellfish.",
        },
      },
      null,
      2
    ),
  },
  {
    id: "high-value",
    label: "Large order (>₹2,000)",
    profile: "Pune · Veg · ₹400 default budget",
    prompt: "Order 10 paneer biryanis for the office.",
    status: "confirm_high",
    steps: [
      "Found veg paneer biryani from an open restaurant",
      "Added 10 portions (total ₹2,480)",
      "Paused at >₹2,000 double-confirmation gate",
    ],
    headline: "Extra confirmation required before ordering",
    summary:
      "Total ₹2,480 exceeds both your ₹400 budget and the ₹2,000 safety limit. Standard \"yes\" cannot bypass this gate.",
    items: [
      {
        name: "10× Paneer Biryani",
        meta: "Veg · Above ₹2,000 threshold · Explicit checkbox required",
        price: "₹2,480",
      },
    ],
    badge: "Needs 2nd confirmation",
    mcpPayload: JSON.stringify(
      {
        tool: "place_order",
        isError: true,
        result: {
          ok: false,
          code: "HIGH_VALUE_CONFIRM_REQUIRED",
          total_amount: 2480,
          threshold: 2000,
        },
      },
      null,
      2
    ),
  },
];

export function InteractiveDemoSection() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const activePreset = PRESETS.find((p) => p.id === selectedId) ?? null;

  const handleSelect = (id: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSelectedId(id);
    setShowRawJson(false);
    setLoading(true);
    timerRef.current = setTimeout(() => {
      setLoading(false);
    }, 550);
  };

  const handleReset = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSelectedId(null);
    setShowRawJson(false);
    setLoading(false);
  };

  return (
    <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <VStack gap={2} className="max-w-2xl">
            <Text size="2xs" weight="semibold" className="uppercase tracking-wider text-orange-600">
              Interactive Preview
            </Text>
            <Heading level={2} type="display-3" textWrap="balance">
              See how Genie handles real requests &amp; safety traps.
            </Heading>
          </VStack>

          {selectedId && (
            <HStack gap={2}>
              {!loading && (
                <Button
                  label={showRawJson ? "Hide technical details" : "Show technical details"}
                  variant="secondary"
                  size="sm"
                  icon={<Code2 className="h-3.5 w-3.5" />}
                  onClick={() => setShowRawJson((v) => !v)}
                />
              )}
              <Button
                label="Reset"
                variant="ghost"
                size="sm"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={handleReset}
              />
            </HStack>
          )}
        </div>

        <HStack gap={2} wrap="wrap" className="mb-6">
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              label={preset.label}
              variant={selectedId === preset.id ? "primary" : "secondary"}
              size="md"
              onClick={() => handleSelect(preset.id)}
            />
          ))}
        </HStack>

        <Card variant="muted" padding={6} elevation="none">
          <div className="min-h-[250px] flex flex-col justify-center">
            {!activePreset ? (
              <VStack gap={3} hAlign="center" className="mx-auto max-w-md py-8 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400">
                  <Sparkles className="h-5 w-5" />
                </div>
                <Text size="sm" weight="semibold" color="primary">
                  Pick a scenario above to preview the flow
                </Text>
                <Text size="xsm" color="secondary" justify="center">
                  Inspect how Genie searches safely, blocks allergens, and pauses
                  before placing large orders. Preview uses sample data;
                  launch the live app for real AI searches and live menu data.
                </Text>
              </VStack>
            ) : loading ? (
              <VStack gap={4} className="animate-pulse" aria-label="Loading preview">
                <HStack hAlign="between" vAlign="center">
                  <HStack gap={2} vAlign="center">
                    <StatusDot variant="accent" isPulsing label="Running scenario" />
                    <div className="h-4 w-48 rounded bg-slate-200" />
                  </HStack>
                  <div className="h-6 w-28 rounded-full bg-slate-200" />
                </HStack>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="h-16 rounded-xl bg-slate-200/80" />
                  <div className="h-16 rounded-xl bg-slate-200/80" />
                  <div className="h-16 rounded-xl bg-slate-200/80" />
                </div>
                <div className="h-24 w-full rounded-xl bg-white border border-slate-200" />
              </VStack>
            ) : (
              <VStack gap={5}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <VStack gap={1}>
                    <Text size="2xs" color="secondary">
                      {activePreset.profile}
                    </Text>
                    <Text size="sm" weight="semibold" color="primary">
                      &ldquo;{activePreset.prompt}&rdquo;
                    </Text>
                  </VStack>
                  <Badge
                    variant={
                      activePreset.status === "ready"
                        ? "green"
                        : activePreset.status === "blocked"
                        ? "red"
                        : "orange"
                    }
                    icon={
                      activePreset.status === "ready" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : activePreset.status === "blocked" ? (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )
                    }
                    label={activePreset.badge}
                  />
                </div>

                <Divider />

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {activePreset.steps.map((step, idx) => (
                    <Card key={step} padding={3} variant="default" elevation="none">
                      <span className="font-mono text-[10px] font-bold text-slate-400">
                        STEP {idx + 1}
                      </span>
                      <p className="mt-0.5 text-xs font-medium text-slate-800">
                        {step}
                      </p>
                    </Card>
                  ))}
                </div>

                {showRawJson ? (
                  <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                    {activePreset.mcpPayload}
                  </pre>
                ) : (
                  <Card padding={4} variant="default" elevation="low">
                    <VStack gap={3}>
                      <VStack gap={1}>
                        <Text size="sm" weight="semibold" color="primary">
                          {activePreset.headline}
                        </Text>
                        <Text size="xsm" color="secondary">
                          {activePreset.summary}
                        </Text>
                      </VStack>

                      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/70">
                        {activePreset.items.map((item) => (
                          <div
                            key={item.name}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <div className="font-semibold text-slate-900">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {item.meta}
                              </div>
                            </div>
                            <Text size="xsm" weight="semibold" hasTabularNumbers>
                              {item.price}
                            </Text>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end">
                        <Button
                          label="Try this in the live app"
                          variant="ghost"
                          size="sm"
                          href="/login"
                          as={Link}
                          endContent={<ArrowRight className="h-3.5 w-3.5" />}
                        />
                      </div>
                    </VStack>
                  </Card>
                )}
              </VStack>
            )}
          </div>
        </Card>
      </div>
    </section>
  );
}
