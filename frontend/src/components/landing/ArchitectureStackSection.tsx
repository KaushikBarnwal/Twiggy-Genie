"use client";

import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ArrowRight, Database, Server, Shield, Smartphone } from "lucide-react";

const FLOW_NODES = [
  {
    icon: Smartphone,
    title: "Clients",
    sub: "Genie Web App, Cursor, Claude Desktop, MCP Inspector",
  },
  {
    icon: Server,
    title: "API & MCP Server",
    sub: "Express 5 · /api/* REST + stateless /mcp (Streamable HTTP)",
  },
  {
    icon: Shield,
    title: "Safety Guardrails",
    sub: "Diet, allergens, closed check, sanitizer, cart-hash gate",
  },
  {
    icon: Database,
    title: "Model & Database",
    sub: "Gemini 3.5 Flash Lite + PostgreSQL (Neon) + Drizzle ORM",
  },
];

const TECH_STACK = [
  "Next.js 16",
  "React 19",
  "TypeScript",
  "Tailwind CSS v4",
  "Astryx UI",
  "Express 5",
  "MCP TypeScript SDK",
  "Vercel AI SDK v7",
  "Gemini 3.5 Flash Lite",
  "PostgreSQL (Neon)",
  "Drizzle ORM",
  "Zod",
  "MapLibre GL + OSRM",
  "Vitest",
];

const METRICS = [
  { value: "31/31", label: "Clean eval intents passed (31/40 w/ 429/503)" },
  { value: "0", label: "Safety, diet, or injection violations" },
  { value: "14/14", label: "Unit & live MCP integration tests" },
  { value: "$0.048", label: "Total cost for 40 live eval intents" },
];

export function ArchitectureStackSection() {
  return (
    <section
      id="stack"
      className="scroll-mt-20 border-b border-slate-200 bg-slate-50 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
        <VStack gap={2} className="max-w-2xl">
          <Text size="2xs" weight="semibold" className="uppercase tracking-wider text-orange-600">
            Architecture &amp; Stack
          </Text>
          <Heading level={2} type="display-3" textWrap="balance">
            Shared services. Stateless MCP. Honest benchmarks.
          </Heading>
          <Text type="body" color="secondary">
            Genie calls the exact same{" "}
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              /mcp
            </code>{" "}
            endpoint with the user&apos;s own token as external AI clients—so
            every surface enforces identical rules.
          </Text>
        </VStack>

        {/* Data flow strip */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:gap-4">
          {FLOW_NODES.map(({ icon: Icon, title, sub }, idx) => (
            <div key={title} className="relative flex items-stretch">
              <div className="w-full">
                <Card padding={5} variant="default" elevation="none" height="100%">
                  <VStack gap={3} hAlign="start">
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-950 text-white">
                      <Icon className="h-4 w-4" />
                    </div>
                    <Text size="sm" weight="semibold" color="primary">
                      {title}
                    </Text>
                    <Text size="xsm" color="secondary" className="leading-relaxed">
                      {sub}
                    </Text>
                  </VStack>
                </Card>
              </div>
              {idx < FLOW_NODES.length - 1 && (
                <ArrowRight
                  aria-hidden="true"
                  className="hidden md:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 h-4 w-4 rounded-full bg-slate-50 text-slate-400"
                />
              )}
            </div>
          ))}
        </div>

        {/* Tech stack badges */}
        <div className="flex flex-wrap gap-2">
          {TECH_STACK.map((tech) => (
            <Badge key={tech} variant="gray" label={tech} />
          ))}
        </div>

        {/* Real metrics + honest limitations */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 grid grid-cols-2 gap-4">
            {METRICS.map((m) => (
              <Card key={m.label} padding={5} variant="default" elevation="low">
                <VStack gap={1}>
                  <Text
                    size="3xl"
                    weight="bold"
                    color="primary"
                    hasTabularNumbers
                  >
                    {m.value}
                  </Text>
                  <Text size="xsm" color="secondary">
                    {m.label}
                  </Text>
                </VStack>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-5">
            <Card padding={5} variant="default" elevation="none" height="100%">
              <VStack gap={3}>
                <Text
                  size="2xs"
                  weight="semibold"
                  color="secondary"
                  className="uppercase tracking-wider"
                >
                  Honest Limitations
                </Text>
                <Divider />
                <ul className="space-y-2 text-xs leading-relaxed text-slate-600">
                  <li>
                    • <strong>40-intent sweep:</strong> 31/31 intents that
                    reached Gemini passed; 9 hit transient free-tier{" "}
                    <code className="font-mono">429</code> /{" "}
                    <code className="font-mono">503</code> errors (
                    <code className="font-mono">cost $0.00</code>,{" "}
                    <code className="font-mono">0</code> violations).
                  </li>
                  <li>
                    • <strong>Delivery tracking:</strong> time-based status
                    simulator and OSRM demo route, not live courier GPS.
                  </li>
                  <li>
                    • <strong>Checkout:</strong> demo mode only—no real
                    payments, SMS OTP, or physical deliveries.
                  </li>
                  <li>
                    • <strong>Dataset scope:</strong> seeded with 120
                    restaurants and 3,000 dishes across 6 cities.
                  </li>
                </ul>
              </VStack>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
