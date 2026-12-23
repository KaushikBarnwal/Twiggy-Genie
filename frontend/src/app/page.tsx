"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { clearToken, getProfileApi, getToken } from "@/lib/api";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    void getProfileApi()
      .then(() => router.replace("/chat"))
      .catch(() => {
        clearToken();
        router.replace("/login");
      });
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600">
      <div className="h-11 w-11 rounded-2xl bg-orange-600 text-white flex items-center justify-center shadow-sm">
        <Sparkles className="h-5 w-5" />
      </div>
      <Loader2 className="h-4 w-4 animate-spin text-orange-600" />
    </div>
  );
}
