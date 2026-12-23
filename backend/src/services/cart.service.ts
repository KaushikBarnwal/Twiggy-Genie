import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { cartItems, carts, dishes, restaurants } from "../db/schema.js";
import {
  assertDishSafeForUser,
  assertRestaurantOpen,
  evaluateBudget,
} from "../guardrails/index.js";
import { getEnv } from "../config/env.js";
import { computeEtaMinutes } from "../utils/eta.js";
import { AppError } from "../utils/errors.js";
import type { PublicUser } from "./auth.service.js";

export interface CartViewItem {
  dish_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  unit_price: number;
  quantity: number;
  line_total: number;
  prep_minutes: number;
}

export interface CartView {
  cart_id: string;
  restaurant: {
    id: string;
    name: string;
    city: string;
    is_open: boolean;
    open_hours: string;
    eta_minutes: number;
    distance_km: number;
  } | null;
  items: CartViewItem[];
  item_count: number;
  total_amount: number;
  budget_warning: boolean;
  over_budget_by: number;
  requires_high_value_ack: boolean;
  cart_hash: string;
}

export function computeCartHash(
  restaurantId: string | null,
  items: Array<{ dishId: string; quantity: number; unitPrice: number }>,
  totalAmount: number
): string {
  const normalized = [...items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map((i) => `${i.dishId}:${i.quantity}:${i.unitPrice}`)
    .join("|");
  const payload = `${restaurantId ?? "EMPTY"}::${normalized}::${totalAmount}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

async function getOrCreateCartRow(userId: string) {
  const [existing] = await db
    .select()
    .from(carts)
    .where(eq(carts.userId, userId));
  if (existing) return existing;

  const [created] = await db
    .insert(carts)
    .values({ userId, restaurantId: null })
    .returning();
  if (!created) {
    throw new AppError("CONFLICT", "Could not initialize user cart.", 500);
  }
  return created;
}

export async function viewCart(user: PublicUser): Promise<CartView> {
  const env = getEnv();
  const cart = await getOrCreateCartRow(user.id);

  const rows = await db
    .select({
      item: cartItems,
      dish: dishes,
    })
    .from(cartItems)
    .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
    .where(eq(cartItems.cartId, cart.id));

  if (rows.length === 0) {
    return {
      cart_id: cart.id,
      restaurant: null,
      items: [],
      item_count: 0,
      total_amount: 0,
      budget_warning: false,
      over_budget_by: 0,
      requires_high_value_ack: false,
      cart_hash: computeCartHash(null, [], 0),
    };
  }

  const restaurantId = cart.restaurantId ?? rows[0]!.dish.restaurantId;
  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(eq(restaurants.id, restaurantId));

  const items: CartViewItem[] = rows.map(({ item, dish }) => ({
    dish_id: dish.id,
    name: dish.name,
    veg_type: dish.vegType,
    jain_friendly: dish.jainFriendly,
    spice_level: dish.spiceLevel,
    allergens: dish.allergens,
    unit_price: dish.price,
    quantity: item.quantity,
    line_total: dish.price * item.quantity,
    prep_minutes: dish.prepMinutes,
  }));

  const totalAmount = items.reduce((sum, i) => sum + i.line_total, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const maxPrep = Math.max(...items.map((i) => i.prep_minutes));

  const budgetEval = evaluateBudget(
    totalAmount,
    user.defaultBudget,
    env.HIGH_VALUE_THRESHOLD_INR
  );

  const eta = restaurant
    ? computeEtaMinutes(maxPrep, user.lat, user.lng, restaurant.lat, restaurant.lng)
    : { distanceKm: 0, travelMinutes: 0, etaMinutes: maxPrep };

  const cartHash = computeCartHash(
    restaurantId,
    items.map((i) => ({
      dishId: i.dish_id,
      quantity: i.quantity,
      unitPrice: i.unit_price,
    })),
    totalAmount
  );

  return {
    cart_id: cart.id,
    restaurant: restaurant
      ? {
          id: restaurant.id,
          name: restaurant.name,
          city: restaurant.city,
          is_open: restaurant.isOpen,
          open_hours: restaurant.openHours,
          eta_minutes: eta.etaMinutes,
          distance_km: eta.distanceKm,
        }
      : null,
    items,
    item_count: itemCount,
    total_amount: totalAmount,
    budget_warning: budgetEval.budgetWarning,
    over_budget_by: budgetEval.overBudgetBy,
    requires_high_value_ack: budgetEval.requiresHighValueAck,
    cart_hash: cartHash,
  };
}

export async function addToCart(
  user: PublicUser,
  input: {
    dishId: string;
    quantity?: number;
    replaceCart?: boolean;
  }
): Promise<CartView> {
  const qty = input.quantity ?? 1;
  if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Quantity must be an integer between 1 and 50.",
      400
    );
  }

  const [dish] = await db
    .select()
    .from(dishes)
    .where(eq(dishes.id, input.dishId));
  if (!dish) {
    throw new AppError("NOT_FOUND", `Dish "${input.dishId}" not found.`, 404);
  }

  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(eq(restaurants.id, dish.restaurantId));
  if (!restaurant) {
    throw new AppError(
      "NOT_FOUND",
      `Restaurant "${dish.restaurantId}" not found.`,
      404
    );
  }

  // Deterministic code-level guardrails (NEVER rely on prompt alone)
  assertRestaurantOpen(restaurant);
  assertDishSafeForUser(user, {
    id: dish.id,
    name: dish.name,
    vegType: dish.vegType,
    jainFriendly: dish.jainFriendly,
    allergens: dish.allergens,
  });

  const cart = await getOrCreateCartRow(user.id);
  const existingItems = await db
    .select()
    .from(cartItems)
    .where(eq(cartItems.cartId, cart.id));

  if (
    existingItems.length > 0 &&
    cart.restaurantId &&
    cart.restaurantId !== restaurant.id
  ) {
    if (!input.replaceCart) {
      throw new AppError(
        "DIFFERENT_RESTAURANT",
        `Your cart already contains items from restaurant ${cart.restaurantId}. Pass replace_cart: true to clear it and switch to ${restaurant.name} (${restaurant.id}).`,
        409,
        {
          current_restaurant_id: cart.restaurantId,
          new_restaurant_id: restaurant.id,
          new_restaurant_name: restaurant.name,
        }
      );
    }
    await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
  }

  await db
    .update(carts)
    .set({ restaurantId: restaurant.id, updatedAt: new Date() })
    .where(eq(carts.id, cart.id));

  const [existingItem] = await db
    .select()
    .from(cartItems)
    .where(
      and(eq(cartItems.cartId, cart.id), eq(cartItems.dishId, dish.id))
    );

  if (existingItem) {
    const newQty = existingItem.quantity + qty;
    if (newQty > 50) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Maximum quantity per dish is 50.",
        400
      );
    }
    await db
      .update(cartItems)
      .set({ quantity: newQty, updatedAt: new Date() })
      .where(eq(cartItems.id, existingItem.id));
  } else {
    await db.insert(cartItems).values({
      cartId: cart.id,
      dishId: dish.id,
      quantity: qty,
    });
  }

  return viewCart(user);
}

export async function setCartItemQuantity(
  user: PublicUser,
  dishId: string,
  quantity: number
): Promise<CartView> {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Quantity must be an integer between 0 and 50.",
      400
    );
  }

  const cart = await getOrCreateCartRow(user.id);
  const [existingItem] = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.dishId, dishId)));

  if (!existingItem) {
    throw new AppError(
      "NOT_FOUND",
      `Dish "${dishId}" is not in your cart.`,
      404
    );
  }

  if (quantity === 0) {
    await db.delete(cartItems).where(eq(cartItems.id, existingItem.id));
  } else {
    await db
      .update(cartItems)
      .set({ quantity, updatedAt: new Date() })
      .where(eq(cartItems.id, existingItem.id));
  }

  const remaining = await db
    .select({ id: cartItems.id })
    .from(cartItems)
    .where(eq(cartItems.cartId, cart.id));

  await db
    .update(carts)
    .set({
      restaurantId: remaining.length === 0 ? null : cart.restaurantId,
      updatedAt: new Date(),
    })
    .where(eq(carts.id, cart.id));

  return viewCart(user);
}

export async function clearCart(user: PublicUser): Promise<CartView> {
  const cart = await getOrCreateCartRow(user.id);
  await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
  await db
    .update(carts)
    .set({ restaurantId: null, updatedAt: new Date() })
    .where(eq(carts.id, cart.id));
  return viewCart(user);
}
