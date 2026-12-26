"use client";

import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";

const STEPS = [
  {
    num: "01",
    title: "Set your food profile once",
    body: "Pick your city, diet (veg, Jain, eggetarian, or non-veg), allergies, and budget—or launch a fresh isolated demo profile in one click.",
  },
  {
    num: "02",
    title: "Ask naturally by text or voice",
    body: "Say what you're craving, make multi-turn edits like \"make it two\", or switch to Hinglish. Every tool checks your profile automatically.",
  },
  {
    num: "03",
    title: "Review, confirm & track live",
    body: "Genie always prepares a 4-check order summary before placing. Confirm once (twice above ₹2,000), then watch it move on a live road map.",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-b border-slate-200 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <VStack gap={2} className="mb-10 max-w-2xl">
          <Text size="2xs" weight="semibold" className="uppercase tracking-wider text-orange-600">
            How It Works
          </Text>
          <Heading level={2} type="display-3" textWrap="balance">
            Three steps from craving to doorstep.
          </Heading>
        </VStack>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <Card key={step.num} padding={6} variant="muted" elevation="none">
              <VStack gap={3} hAlign="start">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-950 font-mono text-xs font-bold text-white">
                  {step.num}
                </span>
                <Heading level={3}>{step.title}</Heading>
                <Text type="supporting" color="secondary" className="leading-relaxed">
                  {step.body}
                </Text>
              </VStack>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
