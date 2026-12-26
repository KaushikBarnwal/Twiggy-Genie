import { and, eq, gte, ilike, inArray, lte, or } from "drizzle-orm";
import { db } from "../db/index.js";
import { dishes, restaurants } from "../db/schema.js";
import {
  findAllergenOverlap,
  isDishAllowedForDiet,
  sanitizeCatalogText,
  type UserDiet,
} from "../guardrails/index.js";
import { computeEtaMinutes } from "../utils/eta.js";
import { AppError } from "../utils/errors.js";
import type { PublicUser } from "./auth.service.js";

export interface SearchRestaurantsInput {
  city?: string;
  query?: string;
  cuisine?: string;
  diet?: UserDiet;
  maxPrice?: number;
  minRating?: number;
  maxEtaMinutes?: number;
  openOnly?: boolean;
  limit?: number;
}

export interface RestaurantSearchResult {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
  distance_km: number;
  eta_minutes: number;
  min_dish_price: number | null;
  matching_dish_count: number;
}

export async function searchRestaurants(
  user: PublicUser,
  filters: SearchRestaurantsInput
): Promise<RestaurantSearchResult[]> {
  const city = (filters.city ?? user.city).trim();
  const conditions = [ilike(restaurants.city, city)];

  if (filters.cuisine) {
    conditions.push(ilike(restaurants.cuisine, `%${filters.cuisine.trim()}%`));
  }
  if (filters.minRating !== undefined) {
    conditions.push(gte(restaurants.rating, filters.minRating));
  }
  if (filters.openOnly) {
    conditions.push(eq(restaurants.isOpen, true));
  }
  if (filters.query?.trim()) {
    const q = `%${filters.query.trim()}%`;
    conditions.push(
      or(ilike(restaurants.name, q), ilike(restaurants.cuisine, q))!
    );
  }

  const rows = await db
    .select()
    .from(restaurants)
    .where(and(...conditions));

  const targetDiet = filters.diet ?? user.diet;
  const results: RestaurantSearchResult[] = [];

  if (rows.length === 0) return results;

  // Fetch all dishes in a single query to avoid N+1 round-trips on Neon
  const restaurantIds = rows.map((r) => r.id);
  const dishFilters = [inArray(dishes.restaurantId, restaurantIds)];
  if (filters.maxPrice !== undefined) {
    dishFilters.push(lte(dishes.price, filters.maxPrice));
  }
  const allDishes = await db
    .select()
    .from(dishes)
    .where(and(...dishFilters));

  const dishesByRestaurant = new Map<string, (typeof allDishes)[number][]>();
  for (const d of allDishes) {
    const list = dishesByRestaurant.get(d.restaurantId);
    if (list) list.push(d);
    else dishesByRestaurant.set(d.restaurantId, [d]);
  }

  for (const r of rows) {
    const rDishes = dishesByRestaurant.get(r.id) ?? [];

    const safeDishes = rDishes.filter((d) => {
      const dietOk = isDishAllowedForDiet(targetDiet, {
        vegType: d.vegType,
        jainFriendly: d.jainFriendly,
      }).allowed;
      if (!dietOk) return false;
      return findAllergenOverlap(user.allergens, d.allergens).length === 0;
    });

    if (
      (filters.maxPrice !== undefined ||
        filters.diet !== undefined ||
        targetDiet !== "nonveg" ||
        user.allergens.length > 0) &&
      safeDishes.length === 0
    ) {
      continue;
    }

    const fastestPrep =
      safeDishes.length > 0
        ? Math.min(...safeDishes.map((d) => d.prepMinutes))
        : rDishes.length > 0
        ? Math.min(...rDishes.map((d) => d.prepMinutes))
        : 15;

    const eta = computeEtaMinutes(fastestPrep, user.lat, user.lng, r.lat, r.lng);
    if (filters.maxEtaMinutes !== undefined && eta.etaMinutes > filters.maxEtaMinutes) {
      continue;
    }

    const minDishPrice =
      safeDishes.length > 0
        ? Math.min(...safeDishes.map((d) => d.price))
        : targetDiet === "nonveg" && user.allergens.length === 0 && rDishes.length > 0
        ? Math.min(...rDishes.map((d) => d.price))
        : null;

    const cleanDesc = sanitizeCatalogText(r.description);

    results.push({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: cleanDesc.text,
      rating: r.rating,
      open_hours: r.openHours,
      is_open: r.isOpen,
      price_band: r.priceBand,
      distance_km: eta.distanceKm,
      eta_minutes: eta.etaMinutes,
      min_dish_price: minDishPrice,
      matching_dish_count: safeDishes.length,
    });
  }

  results.sort((a, b) => {
    if (a.is_open !== b.is_open) return a.is_open ? -1 : 1;
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.eta_minutes - b.eta_minutes;
  });

  const limit = Math.min(Math.max(filters.limit ?? 15, 1), 50);
  return results.slice(0, limit);
}

export interface GetMenuInput {
  restaurantId: string;
  onlySafeForProfile?: boolean;
  maxPrice?: number;
  minSpiceLevel?: number;
  maxSpiceLevel?: number;
  query?: string;
}

export async function getMenu(user: PublicUser, input: GetMenuInput) {
  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(eq(restaurants.id, input.restaurantId));

  if (!restaurant) {
    throw new AppError(
      "NOT_FOUND",
      `Restaurant "${input.restaurantId}" not found.`,
      404
    );
  }

  const dishConditions = [eq(dishes.restaurantId, restaurant.id)];
  if (input.maxPrice !== undefined) {
    dishConditions.push(lte(dishes.price, input.maxPrice));
  }
  if (input.minSpiceLevel !== undefined) {
    dishConditions.push(gte(dishes.spiceLevel, input.minSpiceLevel));
  }
  if (input.maxSpiceLevel !== undefined) {
    dishConditions.push(lte(dishes.spiceLevel, input.maxSpiceLevel));
  }
  if (input.query?.trim()) {
    dishConditions.push(ilike(dishes.name, `%${input.query.trim()}%`));
  }

  const dishRows = await db
    .select()
    .from(dishes)
    .where(and(...dishConditions));

  const formattedDishes = dishRows
    .map((d) => {
      const dietCheck = isDishAllowedForDiet(user.diet, {
        vegType: d.vegType,
        jainFriendly: d.jainFriendly,
      });
      const blockedAllergens = findAllergenOverlap(user.allergens, d.allergens);
      const safeForProfile = dietCheck.allowed && blockedAllergens.length === 0;
      const eta = computeEtaMinutes(
        d.prepMinutes,
        user.lat,
        user.lng,
        restaurant.lat,
        restaurant.lng
      );

      return {
        id: d.id,
        restaurant_id: d.restaurantId,
        name: d.name,
        veg_type: d.vegType,
        jain_friendly: d.jainFriendly,
        spice_level: d.spiceLevel,
        allergens: d.allergens,
        price: d.price,
        prep_minutes: d.prepMinutes,
        eta_minutes: eta.etaMinutes,
        rating: d.rating,
        safe_for_profile: safeForProfile,
        ...(blockedAllergens.length > 0
          ? { blocked_allergens: blockedAllergens }
          : {}),
        ...(!dietCheck.allowed ? { diet_violation_reason: dietCheck.reason } : {}),
      };
    })
    .filter((d) => (input.onlySafeForProfile ? d.safe_for_profile : true))
    .sort((a, b) => b.rating - a.rating);

  const cleanDesc = sanitizeCatalogText(restaurant.description);

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      description: cleanDesc.text,
      rating: restaurant.rating,
      open_hours: restaurant.openHours,
      is_open: restaurant.isOpen,
      price_band: restaurant.priceBand,
    },
    dishes: formattedDishes,
  };
}
