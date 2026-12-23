import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { AppError } from "../utils/errors.js";

export function toolSuccess<T extends Record<string, unknown>>(
  data: T
): CallToolResult {
  const payload = { ok: true as const, ...data };
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
  };
}

export function toolError(err: unknown): CallToolResult {
  const payload =
    err instanceof AppError
      ? err.toJSON()
      : {
          ok: false as const,
          code: "INTERNAL_ERROR",
          message:
            err instanceof Error ? err.message : "An unexpected error occurred.",
        };

  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
  };
}
