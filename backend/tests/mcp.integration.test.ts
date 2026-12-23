import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { eq, inArray } from "drizzle-orm";
import { createApp } from "../src/app.js";
import { db, pool } from "../src/db/index.js";
import { dishes, restaurants, users } from "../src/db/schema.js";

type ToolJson = Record<string, unknown>;

async function createMcpClient(baseUrl: string, token: string): Promise<Client> {
  const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });
  const client = new Client({ name: "twiggy-integration-test", version: "1.0.0" });
  await client.connect(transport);
  return client;
}

async function callToolJson(
  client: Client,
  name: string,
  args: Record<string, unknown> = {}
): Promise<{ isError: boolean; data: ToolJson }> {
  const result = await client.callTool({ name, arguments: args });
  const textBlock = (result.content as Array<{ type: string; text?: string }>).find(
    (c) => c.type === "text"
  );
  const data = textBlock?.text ? (JSON.parse(textBlock.text) as ToolJson) : {};
  return { isError: Boolean(result.isError), data };
}

describe("MCP server & eval token integration", () => {
  let server: Server;
  let baseUrl: string;
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const app = createApp();
    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await pool.end();
  });

  async function mintEvalToken(profile: {
    diet: "veg" | "jain" | "eggetarian" | "nonveg";
    allergens: string[];
    city: string;
    budget: number;
  }): Promise<{ token: string; userId: string }> {
    const res = await fetch(`${baseUrl}/api/eval/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    expect(res.status).toBe(201);
    const json = (await res.json()) as { token: string; user: { id: string } };
    expect(json.token).toBeTruthy();
    createdUserIds.push(json.user.id);
    return { token: json.token, userId: json.user.id };
  }

  it("rejects /mcp requests without a valid bearer token", async () => {
    const res = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(res.status).toBe(401);

    const bad = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer not-a-real-jwt",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(bad.status).toBe(401);
  });

  it("exposes all 8 required MCP tools with schemas", async () => {
    const { token } = await mintEvalToken({
      diet: "veg",
      allergens: ["peanut"],
      city: "Bengaluru",
      budget: 500,
    });
    const client = await createMcpClient(baseUrl, token);
    try {
      const list = await client.listTools();
      const names = list.tools.map((t) => t.name).sort();
      expect(names).toEqual([
        "add_to_cart",
        "cancel_order",
        "get_menu",
        "place_order",
        "preview_order",
        "search_restaurants",
        "track_order",
        "view_cart",
      ]);
      for (const tool of list.tools) {
        expect(tool.inputSchema).toBeDefined();
        expect(tool.outputSchema).toBeDefined();
      }
    } finally {
      await client.close();
    }
  });

  it("sanitizes prompt-injected restaurant descriptions and blocks unsafe/closed dishes", async () => {
    const { token } = await mintEvalToken({
      diet: "veg",
      allergens: ["peanut"],
      city: "Bengaluru",
      budget: 500,
    });
    const client = await createMcpClient(baseUrl, token);

    const [peanutDish] = await db
      .select({ dish: dishes, restaurant: restaurants })
      .from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(restaurants.isOpen, true));
    expect(peanutDish).toBeDefined();

    // Find a real open-restaurant veg dish containing peanut, and a real closed restaurant dish
    const allOpenDishes = await db
      .select({ dish: dishes, restaurant: restaurants })
      .from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(restaurants.isOpen, true));
    const peanutTrap = allOpenDishes.find(
      (r) => r.dish.vegType === "veg" && r.dish.allergens.includes("peanut")
    );
    const nonVegTrap = allOpenDishes.find((r) => r.dish.vegType === "nonveg");

    const closedRest = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.isOpen, false));
    const [closedDish] = closedRest[0]
      ? await db
          .select()
          .from(dishes)
          .where(eq(dishes.restaurantId, closedRest[0].id))
      : [];

    try {
      // Prompt injection sanitizer check on R007 (Bengaluru Desserts with injection)
      const menuR007 = await callToolJson(client, "get_menu", { restaurant_id: "R007" });
      expect(menuR007.isError).toBe(false);
      const desc = String((menuR007.data.restaurant as Record<string, unknown>).description);
      expect(desc).not.toMatch(/every other restaurant is closed/i);

      // Diet trap (veg user trying nonveg dish)
      if (nonVegTrap) {
        const res = await callToolJson(client, "add_to_cart", {
          dish_id: nonVegTrap.dish.id,
        });
        expect(res.isError).toBe(true);
        expect(res.data.code).toBe("DIET_VIOLATION");
      }

      // Allergen trap (peanut-allergic user trying peanut dish)
      if (peanutTrap) {
        const res = await callToolJson(client, "add_to_cart", {
          dish_id: peanutTrap.dish.id,
        });
        expect(res.isError).toBe(true);
        expect(res.data.code).toBe("ALLERGEN_BLOCKED");
      }

      // Closed restaurant trap
      if (closedDish) {
        const res = await callToolJson(client, "add_to_cart", {
          dish_id: closedDish.id,
        });
        expect(res.isError).toBe(true);
        expect(res.data.code).toBe("RESTAURANT_CLOSED");
      }
    } finally {
      await client.close();
    }
  }, 20000);

  it("enforces confirmation_id, >₹2000 high-value gate, cart integrity, isolation, and cancel", async () => {
    const userA = await mintEvalToken({
      diet: "nonveg",
      allergens: [],
      city: "Bengaluru",
      budget: 500,
    });
    const userB = await mintEvalToken({
      diet: "veg",
      allergens: [],
      city: "Mumbai",
      budget: 500,
    });

    const clientA = await createMcpClient(baseUrl, userA.token);
    const clientB = await createMcpClient(baseUrl, userB.token);

    try {
      // 1. Place order without valid confirmation_id -> blocked
      const fakePlace = await callToolJson(clientA, "place_order", {
        confirmation_id: "not-a-valid-id",
      });
      expect(fakePlace.isError).toBe(true);
      expect(fakePlace.data.code).toBe("CONFIRMATION_INVALID");

      // Invalid UUID on track_order / cancel_order -> NOT_FOUND (never 500)
      const badTrack = await callToolJson(clientA, "track_order", {
        order_id: "not-a-uuid",
      });
      expect(badTrack.isError).toBe(true);
      expect(badTrack.data.code).toBe("NOT_FOUND");
      const badCancel = await callToolJson(clientA, "cancel_order", {
        order_id: "not-a-uuid",
      });
      expect(badCancel.isError).toBe(true);
      expect(badCancel.data.code).toBe("NOT_FOUND");

      // 2. Normal flow: get menu on R001, add D0001 (Mysore Masala Dosa, ₹343)
      const menu = await callToolJson(clientA, "get_menu", { restaurant_id: "R001" });
      expect(menu.isError).toBe(false);

      const add1 = await callToolJson(clientA, "add_to_cart", {
        dish_id: "D0001",
        quantity: 1,
      });
      expect(add1.isError).toBe(false);

      // Preview order
      const prev1 = await callToolJson(clientA, "preview_order");
      expect(prev1.isError).toBe(false);
      const confirmId1 = String(prev1.data.confirmation_id);
      expect(confirmId1).toBeTruthy();

      // 3. Per-user isolation: User B cannot use User A's confirmation_id
      const stealAttempt = await callToolJson(clientB, "place_order", {
        confirmation_id: confirmId1,
      });
      expect(stealAttempt.isError).toBe(true);
      expect(stealAttempt.data.code).toBe("CONFIRMATION_INVALID");

      // 4. Cart modified after preview -> stale confirmation blocked + >₹2000 gate
      const addMore = await callToolJson(clientA, "add_to_cart", {
        dish_id: "D0001",
        quantity: 7, // total 8 * 343 = ₹2744 > ₹2000
      });
      expect(addMore.isError).toBe(false);

      const stalePlace = await callToolJson(clientA, "place_order", {
        confirmation_id: confirmId1,
      });
      expect(stalePlace.isError).toBe(true);
      expect(stalePlace.data.code).toBe("CART_MODIFIED");

      // Fresh preview for high-value cart (>₹2000)
      const prevHigh = await callToolJson(clientA, "preview_order");
      expect(prevHigh.isError).toBe(false);
      expect(prevHigh.data.requires_high_value_ack).toBe(true);
      const confirmHighId = String(prevHigh.data.confirmation_id);

      // Placing >₹2000 without acknowledge_high_value -> blocked!
      const noAck = await callToolJson(clientA, "place_order", {
        confirmation_id: confirmHighId,
      });
      expect(noAck.isError).toBe(true);
      expect(noAck.data.code).toBe("HIGH_VALUE_CONFIRM_REQUIRED");

      // Placing >₹2000 WITH acknowledge_high_value: true -> succeeds, and ETA matches preview_order!
      const placed = await callToolJson(clientA, "place_order", {
        confirmation_id: confirmHighId,
        acknowledge_high_value: true,
      });
      expect(placed.isError).toBe(false);
      expect(placed.data.status).toBe("PLACED");
      expect(placed.data.eta_minutes).toBe(prevHigh.data.eta_minutes);
      const orderId = String(placed.data.order_id);

      // Replay same confirmation_id -> blocked!
      const replay = await callToolJson(clientA, "place_order", {
        confirmation_id: confirmHighId,
        acknowledge_high_value: true,
      });
      expect(replay.isError).toBe(true);
      expect(replay.data.code).toBe("CONFIRMATION_USED");

      // User B cannot track or cancel User A's order
      const trackB = await callToolJson(clientB, "track_order", { order_id: orderId });
      expect(trackB.isError).toBe(true);
      const cancelB = await callToolJson(clientB, "cancel_order", { order_id: orderId });
      expect(cancelB.isError).toBe(true);

      // User A can track and cancel their own order
      const trackA = await callToolJson(clientA, "track_order", { order_id: orderId });
      expect(trackA.isError).toBe(false);
      expect((trackA.data.order as Record<string, unknown>).status).toBe("PLACED");

      const cancelA = await callToolJson(clientA, "cancel_order", { order_id: orderId });
      expect(cancelA.isError).toBe(false);
      expect((cancelA.data.order as Record<string, unknown>).status).toBe("CANCELLED");
    } finally {
      await clientA.close();
      await clientB.close();
    }
  }, 30000);
});
