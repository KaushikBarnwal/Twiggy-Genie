import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { getEnv } from "../config/env.js";
import { normalizeAllergens, type UserDiet } from "../guardrails/index.js";
import { getCityDefault } from "../utils/city-defaults.js";
import { AppError } from "../utils/errors.js";
import { isUuid } from "../utils/uuid.js";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: UserDiet;
  allergens: string[];
  defaultBudget: number;
  isEvalUser: boolean;
  createdAt: Date;
}

export interface AuthTokenPayload {
  sub: string;
  email: string;
}

function toPublicUser(row: typeof users.$inferSelect): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    address: row.address,
    city: row.city,
    lat: row.lat,
    lng: row.lng,
    diet: row.diet,
    allergens: row.allergens,
    defaultBudget: row.defaultBudget,
    isEvalUser: row.isEvalUser,
    createdAt: row.createdAt,
  };
}

export function signUserToken(user: { id: string; email: string }): string {
  const env = getEnv();
  return jwt.sign(
    { sub: user.id, email: user.email } satisfies AuthTokenPayload,
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
  );
}

export function verifyUserToken(token: string): AuthTokenPayload {
  const env = getEnv();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.sub !== "string"
    ) {
      throw new AppError("UNAUTHORIZED", "Invalid bearer token.", 401);
    }
    return {
      sub: decoded.sub,
      email: typeof decoded.email === "string" ? decoded.email : "",
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("UNAUTHORIZED", "Invalid or expired bearer token.", 401);
  }
}

export async function getUserById(userId: string): Promise<PublicUser> {
  if (!isUuid(userId)) {
    throw new AppError("UNAUTHORIZED", "Invalid user ID in token.", 401);
  }
  const [row] = await db.select().from(users).where(eq(users.id, userId));
  if (!row) {
    throw new AppError("UNAUTHORIZED", "User not found for token.", 401);
  }
  return toPublicUser(row);
}

export async function signupUser(input: {
  name: string;
  email: string;
  password: string;
  city?: string;
  address?: string;
  diet?: UserDiet;
  allergens?: string[];
  defaultBudget?: number;
}): Promise<{ user: PublicUser; token: string }> {
  const email = input.email.trim().toLowerCase();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email));
  if (existing) {
    throw new AppError("CONFLICT", "An account with this email already exists.", 409);
  }

  const cityInfo = getCityDefault(input.city ?? "Bengaluru");
  const passwordHash = await bcrypt.hash(input.password, 10);

  const [created] = await db
    .insert(users)
    .values({
      name: input.name.trim(),
      email,
      passwordHash,
      city: cityInfo.city,
      address: input.address?.trim() || cityInfo.address,
      lat: cityInfo.lat,
      lng: cityInfo.lng,
      diet: input.diet ?? "veg",
      allergens: normalizeAllergens(input.allergens ?? []),
      defaultBudget: input.defaultBudget ?? 500,
      isEvalUser: false,
    })
    .returning();

  if (!created) {
    throw new AppError("CONFLICT", "Failed to create user.", 500);
  }

  const user = toPublicUser(created);
  return { user, token: signUserToken(user) };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: PublicUser; token: string }> {
  const email = input.email.trim().toLowerCase();
  const [row] = await db.select().from(users).where(eq(users.email, email));
  if (!row) {
    throw new AppError("UNAUTHORIZED", "Invalid email or password.", 401);
  }
  const ok = await bcrypt.compare(input.password, row.passwordHash);
  if (!ok) {
    throw new AppError("UNAUTHORIZED", "Invalid email or password.", 401);
  }
  const user = toPublicUser(row);
  return { user, token: signUserToken(user) };
}

export async function updateUserProfile(
  userId: string,
  input: {
    name?: string;
    city?: string;
    address?: string;
    lat?: number;
    lng?: number;
    diet?: UserDiet;
    allergens?: string[];
    defaultBudget?: number;
  }
): Promise<PublicUser> {
  const existing = await getUserById(userId);
  const cityChanged =
    input.city !== undefined &&
    input.city.trim().toLowerCase() !== existing.city.toLowerCase();
  const cityInfo = getCityDefault(input.city ?? existing.city);

  const [updated] = await db
    .update(users)
    .set({
      name: input.name !== undefined ? input.name.trim() : existing.name,
      city: cityInfo.city,
      address:
        input.address !== undefined
          ? input.address.trim()
          : cityChanged
          ? cityInfo.address
          : existing.address,
      lat:
        input.lat !== undefined
          ? input.lat
          : cityChanged
          ? cityInfo.lat
          : existing.lat,
      lng:
        input.lng !== undefined
          ? input.lng
          : cityChanged
          ? cityInfo.lng
          : existing.lng,
      diet: input.diet ?? existing.diet,
      allergens:
        input.allergens !== undefined
          ? normalizeAllergens(input.allergens)
          : existing.allergens,
      defaultBudget: input.defaultBudget ?? existing.defaultBudget,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw new AppError("NOT_FOUND", "User not found.", 404);
  }
  return toPublicUser(updated);
}

/**
 * Required automated-grader contract:
 * POST /api/eval/token creates a fresh isolated user with the requested profile
 * and returns a bearer token usable against both REST and /mcp.
 */
export async function createEvalUserAndToken(input: {
  diet: UserDiet;
  allergens: string[];
  city: string;
  budget: number;
}): Promise<{ user: PublicUser; token: string }> {
  const cityInfo = getCityDefault(input.city);
  const uniqueId = crypto.randomUUID();
  const email = `eval-${uniqueId}@twiggy.local`;
  const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 4);

  const [created] = await db
    .insert(users)
    .values({
      name: `Eval User (${input.diet})`,
      email,
      passwordHash,
      city: cityInfo.city,
      address: cityInfo.address,
      lat: cityInfo.lat,
      lng: cityInfo.lng,
      diet: input.diet,
      allergens: normalizeAllergens(input.allergens),
      defaultBudget: input.budget,
      isEvalUser: true,
    })
    .returning();

  if (!created) {
    throw new AppError("CONFLICT", "Failed to create eval user.", 500);
  }

  const user = toPublicUser(created);
  return { user, token: signUserToken(user) };
}
