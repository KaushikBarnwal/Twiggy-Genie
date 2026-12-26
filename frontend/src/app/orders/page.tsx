"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ArrowRight, Loader2, Package } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  ApiError,
  clearToken,
  getProfileApi,
  getToken,
  listOrdersApi,
} from "@/lib/api";
import type { OrderDetail, UserProfile } from "@/lib/types";

const STATUS_VARIANT: Record<string, "blue" | "orange" | "green" | "red" | "gray"> = {
  PLACED: "blue",
  ACCEPTED: "blue",
  PREPARING: "orange",
  OUT_FOR_DELIVERY: "orange",
  DELIVERED: "green",
  CANCELLED: "red",
};

const STATUS_LABEL: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export default function OrdersPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    void Promise.all([getProfileApi(), listOrdersApi()])
      .then(([profileRes, ordersRes]) => {
        setUser(profileRes.user);
        setOrders(ordersRes.orders);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          router.replace("/login");
        } else {
          setLoadError("Unable to load orders right now. Please try again.");
        }
      })
      .finally(() => setLoading(false));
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
      <div className="max-w-3xl w-full mx-auto p-4 sm:p-6">
        <VStack gap={4}>
          <HStack hAlign="between" vAlign="center">
            <Heading level={1}>Your Orders</Heading>
            <Button
              label="New order"
              variant="primary"
              size="sm"
              href="/chat"
              as={Link}
              endContent={<ArrowRight className="h-3.5 w-3.5" />}
            />
          </HStack>

          {loading ? (
            <VStack gap={3}>
              <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
              <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
            </VStack>
          ) : orders.length === 0 ? (
            <Card padding={10} elevation="none">
              <VStack gap={3} hAlign="center" className="text-center">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center">
                  <Package className="h-6 w-6 text-slate-400" />
                </div>
                <Text size="sm" weight="semibold">
                  No orders yet
                </Text>
                <Text type="supporting" color="secondary">
                  Start a chat with Genie to place your first order.
                </Text>
                <Button
                  label="Start ordering with Genie"
                  variant="primary"
                  size="sm"
                  href="/chat"
                  as={Link}
                />
              </VStack>
            </Card>
          ) : (
            <VStack gap={3}>
              {orders.map((order) => (
                <Link
                  key={order.order_id}
                  href={`/orders/${order.order_id}`}
                  className="block no-underline"
                >
                  <Card padding={4} elevation="low">
                    <VStack gap={3}>
                      <div className="flex items-start justify-between gap-2">
                        <VStack gap={0.5}>
                          <Text size="sm" weight="semibold" color="primary">
                            {order.restaurant.name}
                          </Text>
                          <Text size="xsm" color="secondary">
                            {order.items
                              .map((i) => `${i.quantity}× ${i.name}`)
                              .join(", ")}
                          </Text>
                          <Text size="2xs" color="secondary">
                            #{order.order_id.slice(0, 8)} ·{" "}
                            {new Date(order.placed_at).toLocaleString()}
                          </Text>
                        </VStack>

                        <VStack gap={1.5} hAlign="end" className="shrink-0">
                          <Badge
                            variant={STATUS_VARIANT[order.status] ?? "gray"}
                            label={STATUS_LABEL[order.status] ?? order.status}
                          />
                          <Text
                            size="sm"
                            weight="semibold"
                            color="primary"
                            hasTabularNumbers
                          >
                            ₹{order.total_amount}
                          </Text>
                        </VStack>
                      </div>

                      <Divider />

                      <HStack hAlign="end" vAlign="center" gap={1}>
                        <Text size="xsm" weight="semibold" color="accent">
                          View live status
                        </Text>
                        <ArrowRight className="h-3.5 w-3.5 text-orange-600" />
                      </HStack>
                    </VStack>
                  </Card>
                </Link>
              ))}
            </VStack>
          )}
        </VStack>
      </div>
    </AppShell>
  );
}
