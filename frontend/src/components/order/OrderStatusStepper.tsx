"use client";

import Link from "next/link";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { CheckCircle2, Circle, MapPin, XCircle } from "lucide-react";
import type { OrderDetail, OrderStatus } from "@/lib/types";

const LABELS: Record<OrderStatus, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

interface OrderStatusStepperProps {
  order: OrderDetail;
  compact?: boolean;
  onCancel?: (orderId: string) => Promise<void>;
  cancelling?: boolean;
}

export function OrderStatusStepper({
  order,
  compact,
  onCancel,
  cancelling,
}: OrderStatusStepperProps) {
  const isCancelled = order.status === "CANCELLED";
  const isDelivered = order.status === "DELIVERED";
  const currentIdx = order.timeline.indexOf(order.status);
  const arrivalTime = new Date(
    new Date(order.placed_at).getTime() + order.eta_minutes * 60_000
  ).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div className={compact ? "mt-2" : undefined}>
      <Card
        padding={compact ? 3 : 5}
        elevation="low"
        variant={isCancelled ? "red" : "default"}
      >
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2}>
            <VStack gap={0.5}>
              <Text size="sm" weight="semibold" color="primary">
                {order.restaurant.name}
              </Text>
              <Text size="xsm" color="secondary" hasTabularNumbers>
                #{order.order_id.slice(0, 8)} · ₹{order.total_amount} · ETA ~
                {order.eta_minutes} min
              </Text>
            </VStack>

            {isCancelled ? (
              <Badge
                variant="red"
                icon={<XCircle className="h-3 w-3" />}
                label={LABELS[order.status]}
              />
            ) : isDelivered ? (
              <Badge variant="green" label={LABELS[order.status]} />
            ) : (
              <HStack gap={1.5} vAlign="center">
                <StatusDot
                  variant="accent"
                  isPulsing
                  label={LABELS[order.status]}
                />
                <Badge variant="orange" label={LABELS[order.status]} />
              </HStack>
            )}
          </HStack>

          {!isCancelled ? (
            <div className="grid grid-cols-5 gap-1.5">
              {order.timeline.map((step, idx) => {
                const done = idx <= currentIdx;
                const active = idx === currentIdx;
                return (
                  <div
                    key={step}
                    className="flex flex-col items-center text-center gap-1 min-w-0"
                  >
                    <div
                      className={`h-1.5 w-full rounded-full transition-colors ${
                        done ? "bg-orange-500" : "bg-slate-200"
                      }`}
                    />
                    <div className="flex items-center justify-center gap-0.5 max-w-full min-w-0">
                      {done ? (
                        <CheckCircle2 className="h-3 w-3 text-orange-600 hidden sm:inline shrink-0" />
                      ) : (
                        <Circle className="h-3 w-3 text-slate-300 hidden sm:inline shrink-0" />
                      )}
                      <span className="truncate min-w-0">
                        <Text
                          size="2xs"
                          weight={active ? "semibold" : "medium"}
                          color={active ? "accent" : done ? "primary" : "secondary"}
                        >
                          {LABELS[step]}
                        </Text>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <Text size="xsm" color="primary">
              This order was cancelled
              {order.cancelled_at
                ? ` at ${new Date(order.cancelled_at).toLocaleTimeString()}`
                : ""}
              .
            </Text>
          )}

          {compact && (
            <>
              <Divider />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Text size="2xs" color="secondary">
                  {isCancelled
                    ? "Order cancelled"
                    : isDelivered
                    ? "Delivered"
                    : `Arriving around ${arrivalTime}`}
                </Text>
                <HStack gap={2} vAlign="center">
                  {order.cancellable && onCancel && (
                    <Button
                      label={cancelling ? "Cancelling..." : "Cancel order"}
                      variant="destructive"
                      size="sm"
                      isLoading={cancelling}
                      onClick={() => void onCancel(order.order_id)}
                    />
                  )}
                  <Button
                    label="Track on live map →"
                    variant="ghost"
                    size="sm"
                    as={Link}
                    href={`/orders/${order.order_id}`}
                    icon={<MapPin className="h-3.5 w-3.5" />}
                  />
                </HStack>
              </div>
            </>
          )}
        </VStack>
      </Card>
    </div>
  );
}
