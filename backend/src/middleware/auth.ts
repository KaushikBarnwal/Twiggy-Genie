import type { NextFunction, Request, Response } from "express";
import {
  getUserById,
  verifyUserToken,
  type PublicUser,
} from "../services/auth.service.js";
import { AppError } from "../utils/errors.js";

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
      bearerToken?: string;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(
        "UNAUTHORIZED",
        "Missing Authorization: Bearer <token> header.",
        401
      );
    }
    const payload = verifyUserToken(token);
    req.user = await getUserById(payload.sub);
    req.bearerToken = token;
    next();
  } catch (err) {
    next(err);
  }
}
