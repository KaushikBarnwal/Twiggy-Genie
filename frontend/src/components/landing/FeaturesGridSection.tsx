"use client";

import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Lock, MapPin, Plug, ShieldCheck } from "lucide-react";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Zero-slip diet & allergy checks",
    body: "Normalizes ingredient variants (like peanuts → peanut, prawns → shellfish) and blocks unsafe dishes before they ever reach your cart.",
  },
  {
    icon: Lock,
    title: "Preview-first confirmation gate",
    body: "Orders only succeed with an unexpired, single-use confirmation ID tied to the exact cart hash. Totals over ₹2,000 require a second confirmation.",
  },
  {
    icon: Plug,
    title: "One MCP server for any assistant",
    body: "Eight typed tools at /mcp with per-user auth. Connect Genie, Cursor, Claude Desktop, or MCP Inspector to the exact same safety rules.",
  },
  {
    icon: MapPin,
    title: "Live status & road-route map",
    body: "Real-time order updates push over SSE into both chat and a free MapLibre satellite/street map routed with OSRM—no map API keys needed.",
  },
];

export function FeaturesGridSection() {
  return (
    <section
      id="features"
      className="scroll-mt-20 border-b border-slate-200 bg-slate-50 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <VStack gap={2} className="mb-10 max-w-2xl">
          <Text size="2xs" weight="semibold" className="uppercase tracking-wider text-orange-600">
            Features
          </Text>
          <Heading level={2} type="display-3" textWrap="balance">
            Built for safety, speed, and real-world interoperability.
          </Heading>
        </VStack>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <Card key={title} padding={6} variant="default" elevation="low">
              <VStack gap={3} hAlign="start">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600">
                  <Icon className="h-5 w-5" />
                </div>
                <Heading level={3}>{title}</Heading>
                <Text type="supporting" color="secondary" className="leading-relaxed">
                  {body}
                </Text>
              </VStack>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
