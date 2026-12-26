"use client";

import Link from "next/link";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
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

export function LandingFooter() {
  return (
    <footer className="bg-white py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <HStack gap={3} vAlign="center">
          <img
            src="/logo.svg"
            alt="Twiggy Genie"
            width={28}
            height={28}
            className="h-7 w-7 rounded-lg"
          />
          <div>
            <Text size="sm" weight="semibold" display="block">
              Twiggy Genie
            </Text>
            <Text size="2xs" color="secondary" display="block">
              Built by Kaushik Barnwal
            </Text>
          </div>
        </HStack>

        <Badge
          variant="gray"
          label="India AI Open · Round 2 · AI Engineer (Build)"
        />

        <HStack gap={2} vAlign="center">
          <Button label="Live Demo" variant="ghost" size="sm" href="/login" as={Link} />
          <Button
            label="GitHub"
            variant="secondary"
            size="sm"
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            icon={<GitHubIcon className="h-3.5 w-3.5" />}
          />
        </HStack>
      </div>
    </footer>
  );
}
