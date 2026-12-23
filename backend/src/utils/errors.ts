export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "ALLERGEN_BLOCKED"
  | "DIET_VIOLATION"
  | "RESTAURANT_CLOSED"
  | "DIFFERENT_RESTAURANT"
  | "EMPTY_CART"
  | "HIGH_VALUE_CONFIRM_REQUIRED"
  | "CONFIRMATION_INVALID"
  | "CONFIRMATION_EXPIRED"
  | "CONFIRMATION_USED"
  | "CART_MODIFIED"
  | "CANNOT_CANCEL";

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;
  constructor(
    code: AppErrorCode,
    message: string,
    statusCode = 400,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
  toJSON() {
    return {
      ok: false as const,
      code: this.code,
      message: this.message,
      ...(this.details ? { details: this.details } : {}),
    };
  }
}
