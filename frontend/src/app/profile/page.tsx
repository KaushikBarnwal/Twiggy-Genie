"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProfileForm } from "@/components/ProfileForm";
import { ApiError, clearToken, getProfileApi, getToken } from "@/lib/api";
import type { UserProfile } from "@/lib/types";

export default function ProfilePage() {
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
    <AppShell user={user}>
      <div className="max-w-xl w-full mx-auto p-4 sm:p-6">
        <Card padding={6} elevation="low">
          <VStack gap={5}>
            <VStack gap={0.5}>
              <Heading level={1}>Your Profile</Heading>
              <Text type="supporting" color="secondary">
                {user.email}
              </Text>
            </VStack>
            <Divider />
            <ProfileForm
              initialUser={user}
              submitLabel="Save Changes"
              showCartWarning
              onSaved={(updated) => setUser(updated)}
            />
          </VStack>
        </Card>
      </div>
    </AppShell>
  );
}
