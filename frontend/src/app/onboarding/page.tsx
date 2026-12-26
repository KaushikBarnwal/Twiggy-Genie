"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ProfileForm } from "@/components/ProfileForm";
import { clearToken, getProfileApi, getToken } from "@/lib/api";
import type { UserProfile } from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    void getProfileApi()
      .then((res) => setUser(res.user))
      .catch(() => {
        clearToken();
        router.replace("/login");
      });
  }, [router]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-orange-50/70 to-slate-50">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <img
            src="/logo.svg"
            alt="Twiggy Genie"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl shadow-sm shrink-0"
          />
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Set up your food preferences
            </h1>
            <p className="text-xs text-slate-500">
              We automatically keep every dish suggestion and order safe for you.
            </p>
          </div>
        </div>

        <ProfileForm
          initialUser={user}
          submitLabel="Save & Start Ordering"
          onSaved={() => router.push("/chat")}
        />
      </div>
    </div>
  );
}
