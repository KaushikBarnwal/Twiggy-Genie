"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { ArrowRight } from "lucide-react";
import { getToken } from "@/lib/api";

export const REPO_URL = "https://github.com/KaushikBarnwal/Twiggy-Genie";

export function LandingNav() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setSignedIn(Boolean(getToken()));
  }, []);

  const demoHref = signedIn ? "/chat" : "/login";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0 no-underline"
        >
          <img
            src="/logo.svg"
            alt="Twiggy Genie"
            width={32}
            height={32}
            className="h-8 w-8 rounded-lg shadow-xs"
          />
          <Text size="base" weight="semibold" color="primary">
            Twiggy Genie
          </Text>
        </Link>

        <nav aria-label="Primary" className="hidden md:block">
          <HStack gap={6} vAlign="center">
            <a
              href="#features"
              className="text-sm font-medium text-slate-600 hover:text-slate-950 transition-colors"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-medium text-slate-600 hover:text-slate-950 transition-colors"
            >
              How It Works
            </a>
            <a
              href="#stack"
              className="text-sm font-medium text-slate-600 hover:text-slate-950 transition-colors"
            >
              Stack
            </a>
          </HStack>
        </nav>

        <Button
          label={signedIn ? "Open App" : "Try Demo"}
          variant="primary"
          size="sm"
          href={demoHref}
          as={Link}
          endContent={<ArrowRight className="h-3.5 w-3.5" />}
        />
      </div>
    </header>
  );
}
