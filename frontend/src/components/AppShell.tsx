"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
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

const DIET_BADGE_STYLES: Record<string, string> = {
  veg: "bg-emerald-50 text-emerald-700 border-emerald-200",
  jain: "bg-green-50 text-green-800 border-green-300",
  eggetarian: "bg-amber-50 text-amber-800 border-amber-200",
  nonveg: "bg-rose-50 text-rose-700 border-rose-200",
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
      <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/chat"
            className="flex items-center gap-2 font-semibold text-slate-900 shrink-0"
          >
            <img
              src="/logo.svg"
              alt="Twiggy Genie"
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg shadow-sm"
            />
            <span className="tracking-tight">Twiggy Genie</span>
          </Link>

          <div className="hidden lg:flex items-center gap-1.5 text-xs ml-2">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              <MapPin className="h-3 w-3 text-orange-600" />
              {user.city}
            </span>
            <span
              className={`inline-flex items-center px-2 py-1 rounded-full border font-medium capitalize ${
                DIET_BADGE_STYLES[user.diet] ?? DIET_BADGE_STYLES.veg
              }`}
            >
              {user.diet}
            </span>
            {user.allergens.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 font-medium">
                <ShieldAlert className="h-3 w-3" />
                No {user.allergens.join(", ")}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              <Wallet className="h-3 w-3 text-slate-500" />₹{user.defaultBudget}
            </span>
          </div>
        </div>

        <nav className="flex items-center gap-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href ||
              (href === "/orders" && pathname.startsWith("/orders/"));
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                  active
                    ? "bg-orange-50 text-orange-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMcpOpen(true)}
            title="Connect another AI assistant"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 transition cursor-pointer ml-1"
          >
            <Plug className="h-3.5 w-3.5" />
            <span className="hidden sm:inline text-xs font-semibold">Connect AI</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden md:inline">Logout</span>
          </button>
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
