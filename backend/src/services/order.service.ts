import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  cartItems,
  carts,
  dishes,
  orderConfirmations,
  orderItems,
  orders,
  restaurants,
  users,
} from "../db/schema.js";
import { getEnv } from "../config/env.js";
import {
  assertDishSafeForUser,
  assertHighValueAcknowledged,
  assertRestaurantOpen,
  evaluateBudget,
} from "../guardrails/index.js";
import { computeEtaMinutes } from "../utils/eta.js";
import { AppError } from "../utils/errors.js";
import { isUuid } from "../utils/uuid.js";
import type { PublicUser } from "./auth.service.js";
import { computeCartHash, viewCart } from "./cart.service.js";
import {
  isCancellableStatus,
  ORDER_TIMELINE,
  syncOrderStatus,
} from "./simulator.service.js";

export async function previewOrder(user: PublicUser) {
  const env = getEnv();
  const cart = await viewCart(user);

  if (!cart.restaurant || cart.items.length === 0) {
    throw new AppError(
      "EMPTY_CART",
      "Your cart is empty. Add at least one dish before previewing an order.",
      400
    );
  }

  // Re-verify restaurant open + every dish safe for current profile
  assertRestaurantOpen({
    id: cart.restaurant.id,
    name: cart.restaurant.name,
    isOpen: cart.restaurant.is_open,
    openHours: cart.restaurant.open_hours,
  });

  for (const item of cart.items) {
    assertDishSafeForUser(user, {
      id: item.dish_id,
      name: item.name,
      vegType: item.veg_type,
      jainFriendly: item.jain_friendly,
      allergens: item.allergens,
    });
  }

  const budgetEval = evaluateBudget(
    cart.total_amount,
    user.defaultBudget,
    env.HIGH_VALUE_THRESHOLD_INR
  );

  const expiresAt = new Date(Date.now() + env.CONFIRMATION_TTL_SECONDS * 1000);
  const snapshot = cart.items.map((i) => ({
    dishId: i.dish_id,
    name: i.name,
    unitPrice: i.unit_price,
    quantity: i.quantity,
    lineTotal: i.line_total,
  }));

  const [confirmation] = await db
    .insert(orderConfirmations)
    .values({
      userId: user.id,
      restaurantId: cart.restaurant.id,
      cartHash: cart.cart_hash,
      totalAmount: cart.total_amount,
      requiresHighValueAck: budgetEval.requiresHighValueAck,
      snapshot,
      expiresAt,
    })
    .returning();

  if (!confirmation) {
    throw new AppError("CONFLICT", "Failed to create order confirmation.", 500);
  }

  return {
    confirmation_id: confirmation.id,
    cart_hash: cart.cart_hash,
    expires_at: confirmation.expiresAt.toISOString(),
    ttl_seconds: env.CONFIRMATION_TTL_SECONDS,
    restaurant: cart.restaurant,
    items: cart.items,
    total_amount: cart.total_amount,
    delivery_address: user.address,
    eta_minutes: cart.restaurant.eta_minutes,
    budget_warning: budgetEval.budgetWarning,
    over_budget_by: budgetEval.overBudgetBy,
    requires_high_value_ack: budgetEval.requiresHighValueAck,
    high_value_threshold: budgetEval.highValueThreshold,
    message: budgetEval.requiresHighValueAck
      ? `Total is ₹${cart.total_amount} (above ₹${budgetEval.highValueThreshold}). Ask the user to explicitly confirm this high-value order, then call place_order with acknowledge_high_value: true.`
      : `Show this summary to the user and wait for explicit confirmation before calling place_order.`,
  };
}

export async function placeOrder(
  user: PublicUser,
  input: {
    confirmationId: string;
    acknowledgeHighValue?: boolean;
  }
) {
  const env = getEnv();
  if (!isUuid(input.confirmationId)) {
    throw new AppError(
      "CONFIRMATION_INVALID",
      "A valid confirmation_id from preview_order is required to place an order.",
      400
    );
  }

  return db.transaction(async (tx) => {
    const [confirmation] = await tx
      .select()
      .from(orderConfirmations)
      .where(
        and(
          eq(orderConfirmations.id, input.confirmationId),
          eq(orderConfirmations.userId, user.id)
        )
      );

    if (!confirmation) {
      throw new AppError(
        "CONFIRMATION_INVALID",
        "Confirmation ID not found or does not belong to this user.",
        404
      );
    }

    if (confirmation.usedAt) {
      throw new AppError(
        "CONFIRMATION_USED",
        "This confirmation ID has already been used. Call preview_order for a new confirmation.",
        409
      );
    }

    if (confirmation.expiresAt.getTime() <= Date.now()) {
      throw new AppError(
        "CONFIRMATION_EXPIRED",
        "This confirmation ID has expired. Call preview_order again.",
        409
      );
    }

    const [cart] = await tx
      .select()
      .from(carts)
      .where(eq(carts.userId, user.id));

    if (!cart) {
      throw new AppError("EMPTY_CART", "Your cart is empty.", 400);
    }

    const rows = await tx
      .select({ item: cartItems, dish: dishes })
      .from(cartItems)
      .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
      .where(eq(cartItems.cartId, cart.id));

    if (rows.length === 0) {
      throw new AppError("EMPTY_CART", "Your cart is empty.", 400);
    }

    const currentTotal = rows.reduce(
      (sum, r) => sum + r.dish.price * r.item.quantity,
      0
    );
    const currentHash = computeCartHash(
      cart.restaurantId,
      rows.map((r) => ({
        dishId: r.dish.id,
        quantity: r.item.quantity,
        unitPrice: r.dish.price,
      })),
      currentTotal
    );

    if (currentHash !== confirmation.cartHash) {
      throw new AppError(
        "CART_MODIFIED",
        "Your cart changed after preview_order. Call preview_order again before placing the order.",
        409
      );
    }

    const [restaurant] = await tx
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, confirmation.restaurantId));

    if (!restaurant) {
      throw new AppError("NOT_FOUND", "Restaurant not found.", 404);
    }

    // Re-verify all guardrails inside transaction
    assertRestaurantOpen(restaurant);
    for (const r of rows) {
      assertDishSafeForUser(user, {
        id: r.dish.id,
        name: r.dish.name,
        vegType: r.dish.vegType,
        jainFriendly: r.dish.jainFriendly,
        allergens: r.dish.allergens,
      });
    }

    assertHighValueAcknowledged(
      currentTotal,
      confirmation.requiresHighValueAck,
      input.acknowledgeHighValue,
      env.HIGH_VALUE_THRESHOLD_INR
    );

    // Atomic single-use claim (prevents concurrent double-order race)
    const now = new Date();
    const claimed = await tx
      .update(orderConfirmations)
      .set({ usedAt: now })
      .where(
        and(
          eq(orderConfirmations.id, confirmation.id),
          eq(orderConfirmations.userId, user.id),
          isNull(orderConfirmations.usedAt)
        )
      )
      .returning({ id: orderConfirmations.id });

    if (claimed.length === 0) {
      throw new AppError(
        "CONFIRMATION_USED",
        "Confirmation ID could not be claimed.",
        409
      );
    }

    const maxPrep = Math.max(...rows.map((r) => r.dish.prepMinutes));
    const { etaMinutes } = computeEtaMinutes(
      maxPrep,
      user.lat,
      user.lng,
      restaurant.lat,
      restaurant.lng
    );

    const [order] = await tx
      .insert(orders)
      .values({
        userId: user.id,
        restaurantId: restaurant.id,
        confirmationId: confirmation.id,
        status: "PLACED",
        totalAmount: currentTotal,
        etaMinutes,
        deliveryAddress: user.address,
        placedAt: now,
        updatedAt: now,
      })
      .returning();

    if (!order) {
      throw new AppError("CONFLICT", "Failed to place order.", 500);
    }

    await tx.insert(orderItems).values(
      rows.map((r) => ({
        orderId: order.id,
        dishId: r.dish.id,
        dishName: r.dish.name,
        unitPrice: r.dish.price,
        quantity: r.item.quantity,
      }))
    );

    // Clear user's cart
    await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await tx
      .update(carts)
      .set({ restaurantId: null, updatedAt: now })
      .where(eq(carts.id, cart.id));

    return {
      order_id: order.id,
      status: order.status,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
      },
      items: rows.map((r) => ({
        dish_id: r.dish.id,
        name: r.dish.name,
        unit_price: r.dish.price,
        quantity: r.item.quantity,
        line_total: r.dish.price * r.item.quantity,
      })),
      total_amount: order.totalAmount,
      eta_minutes: order.etaMinutes,
      delivery_address: order.deliveryAddress,
      placed_at: order.placedAt.toISOString(),
    };
  });
}

async function formatOrderDetail(orderRow: typeof orders.$inferSelect) {
  const synced = await syncOrderStatus(orderRow);
  const [[restaurant], items, [owner]] = await Promise.all([
    db.select().from(restaurants).where(eq(restaurants.id, synced.restaurantId)),
    db.select().from(orderItems).where(eq(orderItems.orderId, synced.id)),
    db
      .select({ lat: users.lat, lng: users.lng })
      .from(users)
      .where(eq(users.id, synced.userId)),
  ]);

  return {
    order_id: synced.id,
    status: synced.status,
    timeline: ORDER_TIMELINE,
    cancellable: isCancellableStatus(synced.status),
    restaurant: restaurant
      ? {
          id: restaurant.id,
          name: restaurant.name,
          city: restaurant.city,
          lat: restaurant.lat,
          lng: restaurant.lng,
        }
      : { id: synced.restaurantId, name: synced.restaurantId, city: "" },
    delivery_location: owner ? { lat: owner.lat, lng: owner.lng } : null,
    items: items.map((i) => ({
      dish_id: i.dishId,
      name: i.dishName,
      unit_price: i.unitPrice,
      quantity: i.quantity,
      line_total: i.unitPrice * i.quantity,
    })),
    total_amount: synced.totalAmount,
    eta_minutes: synced.etaMinutes,
    delivery_address: synced.deliveryAddress,
    placed_at: synced.placedAt.toISOString(),
    updated_at: synced.updatedAt.toISOString(),
    cancelled_at: synced.cancelledAt ? synced.cancelledAt.toISOString() : null,
    delivered_at: synced.deliveredAt ? synced.deliveredAt.toISOString() : null,
  };
}

export async function listUserOrders(user: PublicUser) {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.placedAt));

  if (rows.length === 0) return [];

  const syncedRows = await Promise.all(rows.map(syncOrderStatus));
  const restaurantIds = [...new Set(syncedRows.map((o) => o.restaurantId))];
  const orderIds = syncedRows.map((o) => o.id);

  const [restRows, itemRows] = await Promise.all([
    db.select().from(restaurants).where(inArray(restaurants.id, restaurantIds)),
    db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
  ]);

  const restMap = new Map(restRows.map((r) => [r.id, r]));
  const itemsByOrder = new Map<string, (typeof itemRows)[number][]>();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.orderId);
    if (list) list.push(item);
    else itemsByOrder.set(item.orderId, [item]);
  }

  return syncedRows.map((synced) => {
    const restaurant = restMap.get(synced.restaurantId);
    const items = itemsByOrder.get(synced.id) ?? [];
    return {
      order_id: synced.id,
      status: synced.status,
      timeline: ORDER_TIMELINE,
      cancellable: isCancellableStatus(synced.status),
      restaurant: restaurant
        ? {
            id: restaurant.id,
            name: restaurant.name,
            city: restaurant.city,
            lat: restaurant.lat,
            lng: restaurant.lng,
          }
        : { id: synced.restaurantId, name: synced.restaurantId, city: "" },
      delivery_location: { lat: user.lat, lng: user.lng },
      items: items.map((i) => ({
        dish_id: i.dishId,
        name: i.dishName,
        unit_price: i.unitPrice,
        quantity: i.quantity,
        line_total: i.unitPrice * i.quantity,
      })),
      total_amount: synced.totalAmount,
      eta_minutes: synced.etaMinutes,
      delivery_address: synced.deliveryAddress,
      placed_at: synced.placedAt.toISOString(),
      updated_at: synced.updatedAt.toISOString(),
      cancelled_at: synced.cancelledAt ? synced.cancelledAt.toISOString() : null,
      delivered_at: synced.deliveredAt ? synced.deliveredAt.toISOString() : null,
    };
  });
}

export async function trackOrder(user: PublicUser, orderId: string) {
  if (!isUuid(orderId)) {
    throw new AppError("NOT_FOUND", `Order "${orderId}" not found.`, 404);
  }
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)));

  if (!order) {
    throw new AppError("NOT_FOUND", `Order "${orderId}" not found.`, 404);
  }
  return formatOrderDetail(order);
}

export async function cancelOrder(user: PublicUser, orderId: string) {
  if (!isUuid(orderId)) {
    throw new AppError("NOT_FOUND", `Order "${orderId}" not found.`, 404);
  }
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)));

  if (!order) {
    throw new AppError("NOT_FOUND", `Order "${orderId}" not found.`, 404);
  }

  const synced = await syncOrderStatus(order);
  if (!isCancellableStatus(synced.status)) {
    throw new AppError(
      "CANNOT_CANCEL",
      `Order cannot be cancelled in status "${synced.status}". Orders can only be cancelled in PLACED or ACCEPTED.`,
      409,
      { status: synced.status }
    );
  }

  const now = new Date();
  const [cancelled] = await db
    .update(orders)
    .set({
      status: "CANCELLED",
      cancelledAt: now,
      updatedAt: now,
    })
    .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
    .returning();

  if (!cancelled) {
    throw new AppError("NOT_FOUND", "Order not found.", 404);
  }
  return formatOrderDetail(cancelled);
}
