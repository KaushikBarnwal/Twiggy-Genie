import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { orders } from "../db/schema.js";

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

// Fast demo/hackathon cadence so live tracking advances visibly within minutes:
// 0-15s: PLACED | 15-45s: ACCEPTED | 45-90s: PREPARING | 90-150s: OUT_FOR_DELIVERY | 150s+: DELIVERED
const STAGE_THRESHOLDS_SECONDS: Array<{ status: OrderStatus; minSeconds: number }> = [
  { status: "DELIVERED", minSeconds: 150 },
  { status: "OUT_FOR_DELIVERY", minSeconds: 90 },
  { status: "PREPARING", minSeconds: 45 },
  { status: "ACCEPTED", minSeconds: 15 },
  { status: "PLACED", minSeconds: 0 },
];

export const ORDER_TIMELINE: OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export function computeSimulatedStatus(
  currentStatus: OrderStatus,
  placedAt: Date,
  now = new Date()
): OrderStatus {
  if (currentStatus === "CANCELLED" || currentStatus === "DELIVERED") {
    return currentStatus;
  }
  const elapsedSeconds = Math.max(0, (now.getTime() - placedAt.getTime()) / 1000);
  for (const stage of STAGE_THRESHOLDS_SECONDS) {
    if (elapsedSeconds >= stage.minSeconds) {
      return stage.status;
    }
  }
  return "PLACED";
}

export async function syncOrderStatus(
  orderRow: typeof orders.$inferSelect
): Promise<typeof orders.$inferSelect> {
  const nextStatus = computeSimulatedStatus(orderRow.status, orderRow.placedAt);
  if (nextStatus === orderRow.status) return orderRow;

  const now = new Date();
  const [updated] = await db
    .update(orders)
    .set({
      status: nextStatus,
      updatedAt: now,
      ...(nextStatus === "DELIVERED" ? { deliveredAt: now } : {}),
    })
    .where(eq(orders.id, orderRow.id))
    .returning();

  return updated ?? orderRow;
}

export function isCancellableStatus(status: OrderStatus): boolean {
  return status === "PLACED" || status === "ACCEPTED";
}
