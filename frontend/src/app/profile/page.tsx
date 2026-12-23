"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProfileForm } from "@/components/ProfileForm";
import { clearToken, getProfileApi, getToken } from "@/lib/api";
import type { UserProfile } from "@/lib/types";

export default function ProfilePage() {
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
    <AppShell user={user}>
      <div className="max-w-xl w-full mx-auto p-4 sm:p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Your Profile</h1>
            <p className="text-xs text-slate-500 mt-0.5">{user.email}</p>
          </div>
          <ProfileForm
            initialUser={user}
            submitLabel="Save Changes"
            showCartWarning
            onSaved={(updated) => setUser(updated)}
          />
        </div>
      </div>
    </AppShell>
  );
}
