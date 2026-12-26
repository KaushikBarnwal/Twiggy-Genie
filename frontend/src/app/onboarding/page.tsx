"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Loader2 } from "lucide-react";
import { ProfileForm } from "@/components/ProfileForm";
import { ApiError, clearToken, getProfileApi, getToken } from "@/lib/api";
import type { UserProfile } from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    void getProfileApi()
      .then((res) => setUser(res.user))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          router.replace("/login");
        } else {
          setLoadError("Unable to load your profile right now. Please try again.");
        }
      });
  }, [router]);

  if (!user) {
    if (loadError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center">
          <Text size="sm" color="secondary">
            {loadError}
          </Text>
          <Button
            label="Try again"
            variant="primary"
            size="sm"
            onClick={() => window.location.reload()}
          />
        </div>
      );
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-orange-50/70 to-slate-50">
      <Card width="100%" maxWidth={580} padding={6} elevation="med">
        <VStack gap={5}>
          <HStack gap={3} vAlign="center">
            <img
              src="/logo.svg"
              alt="Twiggy Genie"
              width={40}
              height={40}
              className="h-10 w-10 rounded-xl shadow-sm shrink-0"
            />
            <VStack gap={0.5}>
              <Heading level={1}>Set up your food preferences</Heading>
              <Text type="supporting" color="secondary">
                We automatically keep every dish suggestion and order safe for
                you.
              </Text>
            </VStack>
          </HStack>

          <Divider />

          <ProfileForm
            initialUser={user}
            submitLabel="Save & Start Ordering"
            onSaved={() => router.push("/chat")}
          />
        </VStack>
      </Card>
    </div>
  );
}
