import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/errors.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json(err.toJSON());
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid request payload.",
      details: err.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    });
    return;
  }

  console.error("[API Error]", err);
  res.status(500).json({
    ok: false,
    code: "INTERNAL_ERROR",
    message: "An unexpected server error occurred.",
  });
}
