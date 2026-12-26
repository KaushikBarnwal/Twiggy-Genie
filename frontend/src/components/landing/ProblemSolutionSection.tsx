"use client";

import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { CheckCircle2, XCircle } from "lucide-react";

const PROBLEMS = [
  "Prompt-only rules slip under tricky wording and can add dishes with peanuts or non-veg items.",
  "Hidden text inside restaurant descriptions tries to hijack addresses or fake pre-approval.",
  "Assistants accidentally place large or wrong orders before the user reviews the cart.",
  "Users can't easily tell why a dish failed or switch to another AI app without losing safety.",
];

const SOLUTIONS = [
  "Hard server-side checks block allergen overlaps, diet mismatches, and closed restaurants every time.",
  "Untrusted restaurant descriptions are cleaned and kept strictly separate from instructions.",
  "One-time order confirmations locked to your exact cart prevent accidental repeats, silent edits, and ₹2,000+ surprises.",
  "One shared connection serves Genie, Cursor, Claude Desktop, and other connected assistants identically.",
];

export function ProblemSolutionSection() {
  return (
    <section className="border-b border-slate-200 bg-slate-50 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <VStack gap={2} className="mb-10 max-w-2xl">
          <Text size="2xs" weight="semibold" className="uppercase tracking-wider text-orange-600">
            Why this exists
          </Text>
          <Heading level={2} type="display-3" textWrap="balance">
            Letting an AI assistant order food shouldn&apos;t require crossed fingers.
          </Heading>
        </VStack>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card padding={6} elevation="none" variant="default">
            <VStack gap={4} hAlign="start">
              <Badge
                variant="red"
                icon={<XCircle className="h-3.5 w-3.5" />}
                label="Without code-level checks"
              />
              <Divider />
              <VStack gap={3}>
                {PROBLEMS.map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-600">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                    <span>{item}</span>
                  </div>
                ))}
              </VStack>
            </VStack>
          </Card>

          <Card padding={6} elevation="low" variant="default">
            <VStack gap={4} hAlign="start">
              <Badge
                variant="green"
                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                label="With Twiggy Genie"
              />
              <Divider />
              <VStack gap={3}>
                {SOLUTIONS.map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </div>
                ))}
              </VStack>
            </VStack>
          </Card>
        </div>
      </div>
    </section>
  );
}
