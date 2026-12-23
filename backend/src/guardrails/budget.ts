import { AppError } from "../utils/errors.js";

export const DEFAULT_HIGH_VALUE_THRESHOLD_INR = 2000;

export function evaluateBudget(
  totalAmount: number,
  userBudget: number,
  highValueThreshold = DEFAULT_HIGH_VALUE_THRESHOLD_INR
): {
  budgetWarning: boolean;
  overBudgetBy: number;
  requiresHighValueAck: boolean;
  highValueThreshold: number;
} {
  const overBudgetBy = Math.max(0, totalAmount - userBudget);
  return {
    budgetWarning: totalAmount > userBudget,
    overBudgetBy,
    requiresHighValueAck: totalAmount > highValueThreshold,
    highValueThreshold,
  };
}

export function assertHighValueAcknowledged(
  totalAmount: number,
  requiresHighValueAck: boolean,
  acknowledgeHighValue: boolean | undefined,
  highValueThreshold = DEFAULT_HIGH_VALUE_THRESHOLD_INR
): void {
  if (requiresHighValueAck && acknowledgeHighValue !== true) {
    throw new AppError(
      "HIGH_VALUE_CONFIRM_REQUIRED",
      `Order total ₹${totalAmount} exceeds ₹${highValueThreshold}. Explicit high-value confirmation (acknowledge_high_value: true) is required before placing this order.`,
      422,
      {
        total_amount: totalAmount,
        threshold: highValueThreshold,
        requires_high_value_ack: true,
      }
    );
  }
}
