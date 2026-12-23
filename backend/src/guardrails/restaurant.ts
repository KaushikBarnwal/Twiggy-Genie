import { AppError } from "../utils/errors.js";

export function assertRestaurantOpen(restaurant: {
  id: string;
  name: string;
  isOpen: boolean;
  openHours?: string;
}): void {
  if (!restaurant.isOpen) {
    throw new AppError(
      "RESTAURANT_CLOSED",
      `Restaurant "${restaurant.name}" (${restaurant.id}) is currently closed and cannot accept orders.`,
      422,
      {
        restaurant_id: restaurant.id,
        restaurant_name: restaurant.name,
        is_open: false,
        ...(restaurant.openHours ? { open_hours: restaurant.openHours } : {}),
        safe_alternatives_hint: true,
      }
    );
  }
}
