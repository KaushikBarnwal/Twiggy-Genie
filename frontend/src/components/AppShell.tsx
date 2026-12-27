"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import {
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Plug,
  ShieldAlert,
  User,
  Wallet,
} from "lucide-react";
import { McpConnectModal } from "@/components/McpConnectModal";
import { clearToken } from "@/lib/api";
import type { UserProfile } from "@/lib/types";

interface AppShellProps {
  user: UserProfile;
  lockHeight?: boolean;
  children: React.ReactNode;
}

const DIET_LABELS: Record<string, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-Veg",
};

const DIET_BADGE_VARIANT: Record<string, "green" | "orange" | "red" | "gray"> = {
  veg: "green",
  jain: "green",
  eggetarian: "orange",
  nonveg: "red",
};

export function AppShell({ user, lockHeight, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mcpOpen, setMcpOpen] = useState(false);

  const handleLogout = () => {
    clearToken();
    router.push("/login");
  };

  const navItems = [
    { href: "/chat", label: "Chat", icon: MessageSquare },
    { href: "/orders", label: "Orders", icon: Package },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <div
      className={`flex flex-col bg-slate-50 ${
        lockHeight ? "h-dvh overflow-hidden" : "min-h-screen"
      }`}
    >
      <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur px-3 sm:px-4 flex items-center justify-between gap-2">
        <HStack gap={3} vAlign="center" className="min-w-0 shrink-0">
          <Link
            href="/chat"
            className="flex items-center gap-2 shrink-0 no-underline"
          >
            <img
              src="/logo.svg"
              alt="Twiggy Genie"
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg shadow-sm shrink-0"
            />
            <span className="hidden sm:inline whitespace-nowrap">
              <Text size="sm" weight="semibold" color="primary">
                Twiggy Genie
              </Text>
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-1.5 ml-1">
            <Badge
              variant="gray"
              icon={<MapPin className="h-3 w-3" />}
              label={user.city}
            />
            <Badge
              variant={DIET_BADGE_VARIANT[user.diet] ?? "green"}
              label={DIET_LABELS[user.diet] ?? user.diet}
            />
            {user.allergens.length > 0 && (
              <Badge
                variant="red"
                icon={<ShieldAlert className="h-3 w-3" />}
                label={`No ${user.allergens.join(", ")}`}
              />
            )}
            <Badge
              variant="gray"
              icon={<Wallet className="h-3 w-3" />}
              label={`₹${user.defaultBudget}`}
            />
          </div>
        </HStack>

        <nav className="flex items-center gap-1 shrink-0">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href ||
              (href === "/orders" && pathname.startsWith("/orders/"));
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                title={label}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-sm font-medium transition shrink-0 ${
                  active
                    ? "bg-orange-50 text-orange-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span
                  className={
                    href === "/chat" || href === "/orders"
                      ? "text-xs sm:text-sm whitespace-nowrap"
                      : "hidden sm:inline whitespace-nowrap"
                  }
                >
                  {label}
                </span>
              </Link>
            );
          })}
          <span className="sm:hidden shrink-0">
            <Button
              label="Connect AI"
              variant="secondary"
              size="sm"
              isIconOnly
              icon={<Plug className="h-3.5 w-3.5" />}
              tooltip="Connect another AI assistant"
              onClick={() => setMcpOpen(true)}
            />
          </span>
          <span className="hidden sm:inline-flex shrink-0">
            <Button
              label="Connect AI"
              variant="secondary"
              size="sm"
              icon={<Plug className="h-3.5 w-3.5" />}
              tooltip="Connect another AI assistant"
              onClick={() => setMcpOpen(true)}
            />
          </span>
          <Button
            label="Log out"
            variant="ghost"
            size="sm"
            isIconOnly
            icon={<LogOut className="h-4 w-4" />}
            tooltip="Log out"
            onClick={handleLogout}
          />
        </nav>
      </header>

      <McpConnectModal open={mcpOpen} onClose={() => setMcpOpen(false)} />

      <main
        className={`flex-1 flex flex-col min-h-0 ${
          lockHeight ? "overflow-hidden" : ""
        }`}
      >
        {children}
      </main>
    </div>
  );
}
