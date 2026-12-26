"use client";

import { useEffect, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import type { OrderPreview } from "@/lib/types";

interface ConfirmOrderCardProps {
  preview: OrderPreview;
  cartHash: string | null;
  userDiet?: string;
  userAllergens?: string[];
  userBudget?: number;
  onConfirm: (confirmationId: string, acknowledgeHighValue: boolean) => Promise<void>;
  onRefreshPreview: () => Promise<void>;
  onDismiss?: () => void;
}

const DIET_LABELS: Record<string, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-Veg",
};

export function ConfirmOrderCard({
  preview,
  cartHash,
  userDiet,
  userAllergens,
  userBudget,
  onConfirm,
  onRefreshPreview,
  onDismiss,
}: ConfirmOrderCardProps) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor((new Date(preview.expires_at).getTime() - Date.now()) / 1000))
  );
  const [highValueChecked, setHighValueChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialHash] = useState(preview.cart_hash ?? cartHash);

  useEffect(() => {
    const id = setInterval(() => {
      const next = Math.max(
        0,
        Math.floor((new Date(preview.expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(next);
    }, 1000);
    return () => clearInterval(id);
  }, [preview.expires_at]);

  const expired = secondsLeft === 0;
  const baselineHash = preview.cart_hash ?? initialHash;
  const cartChanged =
    baselineHash !== null && cartHash !== null && baselineHash !== cartHash;
  const invalid = expired || cartChanged;

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(
        preview.confirmation_id,
        preview.requires_high_value_ack ? highValueChecked : false
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    setError(null);
    setRefreshing(true);
    try {
      await onRefreshPreview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh preview.");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className={invalid ? "mt-2 opacity-85" : "mt-2"}>
      <Card
        padding={4}
        elevation={invalid ? "none" : "low"}
        variant={
          invalid
            ? "muted"
            : preview.requires_high_value_ack
            ? "yellow"
            : "default"
        }
      >
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="start" gap={2}>
            <VStack gap={0.5}>
              <HStack gap={1.5} vAlign="center">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <Text size="sm" weight="semibold" color="primary">
                  Order Preview
                </Text>
              </HStack>
              <Text size="xsm" color="secondary">
                {preview.restaurant?.name ?? "Restaurant"} · ETA ~
                {preview.eta_minutes} min
              </Text>
            </VStack>

            <Badge
              variant={invalid ? "neutral" : "gray"}
              icon={<Clock className="h-3 w-3" />}
              label={expired ? "Expired" : `${mins}:${secs}`}
            />
          </HStack>

          <Divider />

          <ul className="space-y-1.5 text-xs text-slate-800">
            {preview.items.map((item) => (
              <li
                key={item.dish_id}
                className="flex items-center justify-between gap-2"
              >
                <Text size="xsm" color="primary">
                  <strong>{item.quantity}×</strong> {item.name}
                </Text>
                <Text size="xsm" color="primary" hasTabularNumbers>
                  ₹{item.line_total}
                </Text>
              </li>
            ))}
          </ul>

          <Divider />

          <VStack gap={2}>
            <HStack hAlign="between" vAlign="center">
              <Text size="sm" weight="semibold" color="primary">
                Total
              </Text>
              <Text size="sm" weight="semibold" color="primary" hasTabularNumbers>
                ₹{preview.total_amount}
              </Text>
            </HStack>

            <HStack gap={1.5} vAlign="center">
              <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
              <div className="min-w-0 flex-1 truncate">
                <Text size="xsm" color="secondary">
                  {preview.delivery_address}
                </Text>
              </div>
            </HStack>

            {/* 4-Check Server Guardrail Verification Grid */}
            <Card padding={3} variant="muted" elevation="none">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <HStack gap={1.5} vAlign="start">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <VStack gap={0}>
                    <Text size="2xs" weight="semibold" color="primary">
                      Diet:{" "}
                      {userDiet
                        ? DIET_LABELS[userDiet] ?? userDiet
                        : "Verified"}
                    </Text>
                    <Text size="2xs" color="secondary">
                      Every dish fits
                    </Text>
                  </VStack>
                </HStack>

                <HStack gap={1.5} vAlign="start">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <VStack gap={0}>
                    <Text size="2xs" weight="semibold" color="primary">
                      Allergens:{" "}
                      {userAllergens && userAllergens.length > 0
                        ? `no ${userAllergens.join(", ")}`
                        : "none blocked"}
                    </Text>
                    <Text size="2xs" color="secondary">
                      Checked & safe
                    </Text>
                  </VStack>
                </HStack>

                <HStack gap={1.5} vAlign="start">
                  {preview.budget_warning ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  <VStack gap={0}>
                    <Text size="2xs" weight="semibold" color="primary">
                      Budget: {userBudget ? `₹${userBudget}` : "Check"}
                    </Text>
                    <Text size="2xs" color="secondary">
                      {preview.budget_warning
                        ? `₹${preview.over_budget_by} over default`
                        : `Total ₹${preview.total_amount} fits`}
                    </Text>
                  </VStack>
                </HStack>

                <HStack gap={1.5} vAlign="start">
                  {preview.restaurant?.is_open === false ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  <VStack gap={0}>
                    <Text size="2xs" weight="semibold" color="primary">
                      Restaurant & dishes
                    </Text>
                    <Text size="2xs" color="secondary">
                      {preview.restaurant?.is_open === false
                        ? "Currently closed"
                        : "Open and available"}
                    </Text>
                  </VStack>
                </HStack>
              </div>
            </Card>

            {preview.requires_high_value_ack && !invalid && (
              <Card padding={3} variant="orange" elevation="none">
                <VStack gap={2}>
                  <HStack gap={2} vAlign="start">
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                    <Text size="xsm" weight="medium" color="primary">
                      Large order check: your total is ₹{preview.total_amount}{" "}
                      (above ₹{preview.high_value_threshold}). Please confirm to
                      continue.
                    </Text>
                  </HStack>
                  <CheckboxInput
                    size="sm"
                    label={`Yes, I confirm placing this order above ₹${preview.high_value_threshold}.`}
                    value={highValueChecked}
                    onChange={(checked) => setHighValueChecked(checked)}
                  />
                </VStack>
              </Card>
            )}

            {invalid && (
              <Card padding={2} variant="gray" elevation="none">
                <Text size="xsm" color="secondary">
                  {cartChanged
                    ? "Your cart was updated. Refresh to review the latest order."
                    : "This order summary expired. Refresh to check the latest total."}
                </Text>
              </Card>
            )}

            {error && (
              <Card padding={2} variant="red" elevation="none">
                <Text size="xsm" color="primary">
                  {error}
                </Text>
              </Card>
            )}

            <HStack gap={2} vAlign="center">
              <div className="flex-1">
                {invalid ? (
                  <Button
                    label="Refresh Preview"
                    variant="secondary"
                    size="sm"
                    width="100%"
                    isLoading={refreshing}
                    onClick={() => void handleRefresh()}
                  />
                ) : (
                  <Button
                    label={`Confirm Order (₹${preview.total_amount})`}
                    variant="primary"
                    size="sm"
                    width="100%"
                    isLoading={submitting}
                    isDisabled={
                      preview.requires_high_value_ack && !highValueChecked
                    }
                    onClick={() => void handleConfirm()}
                  />
                )}
              </div>
              {onDismiss && (
                <Button
                  label="Cancel"
                  variant="secondary"
                  size="sm"
                  onClick={onDismiss}
                />
              )}
            </HStack>
          </VStack>
        </VStack>
      </Card>
    </div>
  );
}
