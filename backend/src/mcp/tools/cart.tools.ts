import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { PublicUser } from "../../services/auth.service.js";
import { addToCart, viewCart } from "../../services/cart.service.js";
import { toolError, toolSuccess } from "../helpers.js";

export const cartSchema = z.object({
  cart_id: z.string(),
  restaurant: z
    .object({
      id: z.string(),
      name: z.string(),
      city: z.string(),
      is_open: z.boolean(),
      open_hours: z.string(),
      eta_minutes: z.number(),
      distance_km: z.number(),
    })
    .nullable(),
  items: z.array(
    z.object({
      dish_id: z.string(),
      name: z.string(),
      veg_type: z.enum(["veg", "egg", "nonveg"]),
      jain_friendly: z.boolean(),
      spice_level: z.number(),
      allergens: z.array(z.string()),
      unit_price: z.number(),
      quantity: z.number(),
      line_total: z.number(),
      prep_minutes: z.number(),
    })
  ),
  item_count: z.number(),
  total_amount: z.number(),
  budget_warning: z.boolean(),
  over_budget_by: z.number(),
  requires_high_value_ack: z.boolean(),
  cart_hash: z.string(),
});

export function registerCartTools(server: McpServer, user: PublicUser): void {
  server.registerTool(
    "add_to_cart",
    {
      title: "Add Dish to Cart",
      description:
        "Add a dish (by dish_id, e.g. D0001) to the authenticated user's cart. Enforces diet, allergen, closed-restaurant, and single-restaurant rules in code.",
      inputSchema: {
        dish_id: z.string().min(1).describe("Dish ID, e.g. D0001"),
        quantity: z.number().int().min(1).max(50).default(1).describe("Quantity to add (1-50)"),
        replace_cart: z
          .boolean()
          .optional()
          .describe("Set true only if user explicitly confirms switching restaurants"),
      },
      outputSchema: {
        ok: z.literal(true),
        cart: cartSchema,
      },
    },
    async (args) => {
      try {
        const cart = await addToCart(user, {
          dishId: args.dish_id,
          quantity: args.quantity,
          replaceCart: args.replace_cart,
        });
        return toolSuccess({ cart });
      } catch (err) {
        return toolError(err);
      }
    }
  );

  server.registerTool(
    "view_cart",
    {
      title: "View Cart",
      description:
        "View the authenticated user's current cart, subtotal, ETA, budget warning, and high-value confirmation flag.",
      inputSchema: {},
      outputSchema: {
        ok: z.literal(true),
        cart: cartSchema,
      },
    },
    async () => {
      try {
        const cart = await viewCart(user);
        return toolSuccess({ cart });
      } catch (err) {
        return toolError(err);
      }
    }
  );
}
