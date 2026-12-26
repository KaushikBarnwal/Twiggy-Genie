"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ArrowLeft, Loader2, MapPin } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LiveDeliveryMap } from "@/components/order/LiveDeliveryMap";
import { OrderStatusStepper } from "@/components/order/OrderStatusStepper";
import {
  ApiError,
  cancelOrderApi,
  clearToken,
  getOrderApi,
  getProfileApi,
  getToken,
  subscribeOrderStream,
} from "@/lib/api";
import type { OrderDetail, UserProfile } from "@/lib/types";

export default function OrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
        </div>
      }
    >
      <OrderDetailContent />
    </Suspense>
  );
}

function OrderDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params?.id;

  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    if (!orderId) return;

    let closed = false;
    let unsubscribe: (() => void) | undefined;
    let pollTimer: ReturnType<typeof setInterval> | undefined;

    const startPollingFallback = () => {
      if (closed || pollTimer) return;
      pollTimer = setInterval(() => {
        void getOrderApi(orderId)
          .then((res) => {
            if (closed) return;
            setOrder(res.order);
            if (
              res.order.status === "DELIVERED" ||
              res.order.status === "CANCELLED"
            ) {
              setLiveConnected(false);
              if (pollTimer) {
                clearInterval(pollTimer);
                pollTimer = undefined;
              }
            } else {
              setLiveConnected(true);
            }
          })
          .catch(() => {
            // keep retrying on transient blips
          });
      }, 5000);
    };

    void Promise.allSettled([getProfileApi(), getOrderApi(orderId)]).then(
      ([profileRes, orderRes]) => {
        if (closed) return;
        if (profileRes.status === "rejected") {
          const err = profileRes.reason;
          if (err instanceof ApiError && err.status === 401) {
            clearToken();
            router.replace("/login");
          } else {
            setLoadError("Unable to load this order right now. Please try again.");
          }
          return;
        }
        setUser(profileRes.value.user);

        if (orderRes.status === "rejected") {
          const err = orderRes.reason;
          if (err instanceof ApiError && err.status === 401) {
            clearToken();
            router.replace("/login");
          } else {
            setNotFound(true);
          }
          return;
        }

        const loadedOrder = orderRes.value.order;
        setOrder(loadedOrder);
        if (
          loadedOrder.status !== "DELIVERED" &&
          loadedOrder.status !== "CANCELLED"
        ) {
          setLiveConnected(true);
          unsubscribe = subscribeOrderStream(
            orderId,
            (updated) => {
              if (closed) return;
              setOrder(updated);
              if (
                updated.status === "DELIVERED" ||
                updated.status === "CANCELLED"
              ) {
                setLiveConnected(false);
                if (pollTimer) {
                  clearInterval(pollTimer);
                  pollTimer = undefined;
                }
              }
            },
            () => {
              if (closed) return;
              setLiveConnected(false);
              startPollingFallback();
            }
          );
          startPollingFallback();
        }
      }
    );

    return () => {
      closed = true;
      unsubscribe?.();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [orderId, router]);

  const handleCancel = async () => {
    if (!order) return;
    setError(null);
    setCancelling(true);
    try {
      const res = await cancelOrderApi(order.order_id);
      setOrder(res.order);
      setLiveConnected(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not cancel order."
      );
    } finally {
      setCancelling(false);
    }
  };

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
      <div className="max-w-2xl w-full mx-auto p-4 sm:p-6">
        <VStack gap={4}>
          <HStack hAlign="between" vAlign="center">
            <Button
              label="Back to orders"
              variant="ghost"
              size="sm"
              href="/orders"
              as={Link}
              icon={<ArrowLeft className="h-4 w-4" />}
            />
            {liveConnected && (
              <HStack gap={1.5} vAlign="center">
                <StatusDot variant="success" isPulsing label="Live updates" />
                <Text size="xsm" weight="medium" color="primary">
                  Live
                </Text>
              </HStack>
            )}
          </HStack>

          {notFound ? (
            <Card padding={10} elevation="none">
              <VStack gap={2} hAlign="center" className="text-center">
                <Heading level={1}>Order not found</Heading>
                <Text type="supporting" color="secondary">
                  This order does not exist or belongs to another account.
                </Text>
                <Button
                  label="Go to Orders"
                  variant="primary"
                  size="sm"
                  href="/orders"
                  as={Link}
                />
              </VStack>
            </Card>
          ) : !order ? (
            <div className="h-48 rounded-2xl bg-slate-200/70 animate-pulse" />
          ) : (
            <>
              <OrderStatusStepper order={order} />
              <LiveDeliveryMap order={order} />
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              <Card padding={5} elevation="low">
                <VStack gap={3}>
                  <Heading level={2}>Receipt</Heading>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {order.items.map((item) => (
                      <li
                        key={item.dish_id}
                        className="flex items-center justify-between"
                      >
                        <span>
                          <span className="font-semibold">{item.quantity}×</span>{" "}
                          {item.name}
                        </span>
                        <Text size="xsm" hasTabularNumbers>
                          ₹{item.line_total}
                        </Text>
                      </li>
                    ))}
                  </ul>
                  <Divider />
                  <HStack hAlign="between" vAlign="center">
                    <Text size="sm" weight="bold">
                      Total
                    </Text>
                    <Text size="sm" weight="bold" hasTabularNumbers>
                      ₹{order.total_amount}
                    </Text>
                  </HStack>
                  <HStack gap={1.5} vAlign="center">
                    <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                    <Text size="xsm" color="secondary">
                      {order.delivery_address}
                    </Text>
                  </HStack>

                  {order.cancellable && (
                    <Button
                      label="Cancel Order"
                      variant="destructive"
                      width="100%"
                      isLoading={cancelling}
                      onClick={() => void handleCancel()}
                    />
                  )}
                </VStack>
              </Card>
            </>
          )}
        </VStack>
      </div>
    </AppShell>
  );
}
