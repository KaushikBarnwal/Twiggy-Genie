import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { PublicUser } from "../../services/auth.service.js";
import {
  cancelOrder,
  placeOrder,
  previewOrder,
  trackOrder,
} from "../../services/order.service.js";
import { toolError, toolSuccess } from "../helpers.js";

const orderItemSchema = z.object({
  dish_id: z.string(),
  name: z.string(),
  unit_price: z.number(),
  quantity: z.number(),
  line_total: z.number(),
});

const orderDetailSchema = z.object({
  order_id: z.string(),
  status: z.enum([
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
  ]),
  timeline: z.array(z.string()),
  cancellable: z.boolean(),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    lat: z.number().optional(),
    lng: z.number().optional(),
  }),
  delivery_location: z
    .object({
      lat: z.number(),
      lng: z.number(),
    })
    .nullable()
    .optional(),
  items: z.array(orderItemSchema),
  total_amount: z.number(),
  eta_minutes: z.number(),
  delivery_address: z.string(),
  placed_at: z.string(),
  updated_at: z.string(),
  cancelled_at: z.string().nullable(),
  delivered_at: z.string().nullable(),
});

export function registerOrderTools(server: McpServer, user: PublicUser): void {
  server.registerTool(
    "preview_order",
    {
      title: "Preview Order",
      description:
        "Validate the cart against all guardrails and generate a single-use, time-limited confirmation_id required by place_order. Always show the preview to the user and wait for explicit confirmation.",
      inputSchema: {},
      outputSchema: {
        ok: z.literal(true),
        confirmation_id: z.string(),
        cart_hash: z.string(),
        expires_at: z.string(),
        ttl_seconds: z.number(),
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
        items: z.array(z.record(z.string(), z.unknown())),
        total_amount: z.number(),
        delivery_address: z.string(),
        eta_minutes: z.number(),
        budget_warning: z.boolean(),
        over_budget_by: z.number(),
        requires_high_value_ack: z.boolean(),
        high_value_threshold: z.number(),
        message: z.string(),
      },
    },
    async () => {
      try {
        const preview = await previewOrder(user);
        return toolSuccess({
          ...preview,
          items: preview.items.map((item) => ({ ...item })),
        });
      } catch (err) {
        return toolError(err);
      }
    }
  );

  server.registerTool(
    "place_order",
    {
      title: "Place Order",
      description:
        "Place an order using a valid, unexpired, unused confirmation_id from preview_order. Orders above ₹2,000 require acknowledge_high_value: true after explicit user confirmation.",
      inputSchema: {
        confirmation_id: z
          .string()
          .min(1)
          .describe("Confirmation ID returned by preview_order"),
        acknowledge_high_value: z
          .boolean()
          .optional()
          .describe("Required true when order total exceeds ₹2,000"),
      },
      outputSchema: {
        ok: z.literal(true),
        order_id: z.string(),
        status: z.enum(["PLACED"]),
        restaurant: z.object({
          id: z.string(),
          name: z.string(),
        }),
        items: z.array(orderItemSchema),
        total_amount: z.number(),
        eta_minutes: z.number(),
        delivery_address: z.string(),
        placed_at: z.string(),
      },
    },
    async (args) => {
      try {
        const order = await placeOrder(user, {
          confirmationId: args.confirmation_id,
          acknowledgeHighValue: args.acknowledge_high_value,
        });
        return toolSuccess(order);
      } catch (err) {
        return toolError(err);
      }
    }
  );

  server.registerTool(
    "track_order",
    {
      title: "Track Order",
      description:
        "Get the current simulated status (PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED) and details for an order belonging to the user.",
      inputSchema: {
        order_id: z.string().min(1).describe("Order ID to track"),
      },
      outputSchema: {
        ok: z.literal(true),
        order: orderDetailSchema,
      },
    },
    async (args) => {
      try {
        const order = await trackOrder(user, args.order_id);
        return toolSuccess({ order });
      } catch (err) {
        return toolError(err);
      }
    }
  );

  server.registerTool(
    "cancel_order",
    {
      title: "Cancel Order",
      description:
        "Cancel an order belonging to the authenticated user. Only succeeds while status is PLACED or ACCEPTED.",
      inputSchema: {
        order_id: z.string().min(1).describe("Order ID to cancel"),
      },
      outputSchema: {
        ok: z.literal(true),
        order: orderDetailSchema,
      },
    },
    async (args) => {
      try {
        const order = await cancelOrder(user, args.order_id);
        return toolSuccess({ order });
      } catch (err) {
        return toolError(err);
      }
    }
  );
}
