"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { ArrowRight, Menu, X } from "lucide-react";
import { getToken } from "@/lib/api";

export const REPO_URL = "https://github.com/KaushikBarnwal/Twiggy-Genie";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#stack", label: "Stack" },
] as const;

function subscribeStorage(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export function LandingNav() {
  const signedIn = useSyncExternalStore(
    subscribeStorage,
    () => Boolean(getToken()),
    () => false
  );
  const [menuOpen, setMenuOpen] = useState(false);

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
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-slate-600 hover:text-slate-950 transition-colors"
              >
                {link.label}
              </a>
            ))}
          </HStack>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            label={signedIn ? "Open App" : "Try Demo"}
            variant="primary"
            size="sm"
            href={demoHref}
            as={Link}
            endContent={<ArrowRight className="h-3.5 w-3.5" />}
          />
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden cursor-pointer"
          >
            {menuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile"
          className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
