import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import crypto from "node:crypto";
import { inArray } from "drizzle-orm";
import { createApp } from "../src/app.js";
import { db, pool } from "../src/db/index.js";
import { users } from "../src/db/schema.js";

describe("auth routes & order SSE stream integration", () => {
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

  it("handles signup, duplicate email 409, login, bad password 401, and SSE order stream", async () => {
    const email = `auth-test-${crypto.randomUUID()}@twiggy.local`;
    const password = "TestPassword123!";

    // 1. Signup
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test User",
        email,
        password,
        city: "Bengaluru",
        diet: "nonveg",
      }),
    });
    expect(signupRes.status).toBe(201);
    const signupJson = (await signupRes.json()) as {
      token: string;
      user: { id: string; email: string };
    };
    expect(signupJson.token).toBeTruthy();
    createdUserIds.push(signupJson.user.id);

    // 2. Duplicate email -> 409
    const dupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Dup", email, password }),
    });
    expect(dupRes.status).toBe(409);

    // 3. Bad password -> 401
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "wrong-password" }),
    });
    expect(badLogin.status).toBe(401);

    // 4. Valid login -> 200
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    expect(loginRes.status).toBe(200);
    const { token } = (await loginRes.json()) as { token: string };
    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    // 5. Create order & verify SSE stream headers + initial event
    const addRes = await fetch(`${baseUrl}/api/cart/items`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ dish_id: "D0001", quantity: 1 }),
    });
    expect(addRes.status).toBe(200);

    const prevRes = await fetch(`${baseUrl}/api/orders/preview`, {
      method: "POST",
      headers: authHeaders,
    });
    expect(prevRes.status).toBe(200);
    const { preview } = (await prevRes.json()) as {
      preview: { confirmation_id: string };
    };

    const placeRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ confirmation_id: preview.confirmation_id }),
    });
    expect(placeRes.status).toBe(201);
    const { order } = (await placeRes.json()) as { order: { order_id: string } };

    // Verify batched listUserOrders returns the order cleanly
    const listRes = await fetch(`${baseUrl}/api/orders`, { headers: authHeaders });
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { orders: Array<{ order_id: string }> };
    expect(listJson.orders.some((o) => o.order_id === order.order_id)).toBe(true);

    // Verify SSE stream sends initial order state
    const controller = new AbortController();
    const sseRes = await fetch(`${baseUrl}/api/orders/${order.order_id}/stream`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    expect(sseRes.status).toBe(200);
    expect(sseRes.headers.get("content-type")).toContain("text/event-stream");
    const reader = sseRes.body!.getReader();
    const { value } = await reader.read();
    const firstChunk = new TextDecoder().decode(value);
    expect(firstChunk).toContain(`"order_id":"${order.order_id}"`);
    expect(firstChunk).toContain(`"status":"PLACED"`);
    expect(firstChunk).toContain(`"delivery_location"`);
    expect(firstChunk).toContain(`"lat":`);
    expect(firstChunk).toContain(`"lng":`);
    controller.abort();
  }, 25000);
});
