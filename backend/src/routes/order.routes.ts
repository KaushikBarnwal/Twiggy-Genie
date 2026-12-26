import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import {
  cancelOrder,
  listUserOrders,
  placeOrder,
  previewOrder,
  trackOrder,
} from "../services/order.service.js";

const router = Router();
router.use(requireAuth);

const placeOrderSchema = z.object({
  confirmation_id: z.string().min(1),
  acknowledge_high_value: z.boolean().optional(),
});

router.post("/preview", async (req, res, next) => {
  try {
    const preview = await previewOrder(req.user!);
    res.json({ ok: true, preview });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const parsed = placeOrderSchema.parse(req.body);
    const order = await placeOrder(req.user!, {
      confirmationId: parsed.confirmation_id,
      acknowledgeHighValue: parsed.acknowledge_high_value,
    });
    res.status(201).json({ ok: true, order });
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const orders = await listUserOrders(req.user!);
    res.json({ ok: true, orders });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const order = await trackOrder(req.user!, String(req.params.id));
    res.json({ ok: true, order });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/cancel", async (req, res, next) => {
  try {
    const order = await cancelOrder(req.user!, String(req.params.id));
    res.json({ ok: true, order });
  } catch (err) {
    next(err);
  }
});

// SSE endpoint for live order status updates (G3)
router.get("/:id/stream", async (req, res, next) => {
  const orderId = String(req.params.id);
  const user = req.user!;

  try {
    const initial = await trackOrder(user, orderId);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const send = (data: unknown) => {
      if (!res.writableEnded && !res.destroyed) {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    };

    send(initial);

    if (initial.status === "DELIVERED" || initial.status === "CANCELLED") {
      res.end();
      return;
    }

    let lastStatus: string = initial.status;
    let closed = false;
    const timer = setInterval(async () => {
      if (closed || res.writableEnded || res.destroyed) {
        clearInterval(timer);
        return;
      }
      try {
        const latest = await trackOrder(user, orderId);
        if (closed || res.writableEnded || res.destroyed) {
          clearInterval(timer);
          return;
        }
        if (latest.status !== lastStatus) {
          lastStatus = latest.status;
          send(latest);
        }
        if (latest.status === "DELIVERED" || latest.status === "CANCELLED") {
          closed = true;
          clearInterval(timer);
          res.end();
        }
      } catch {
        closed = true;
        clearInterval(timer);
        if (!res.writableEnded) res.end();
      }
    }, 3000);

    res.on("close", () => {
      closed = true;
      clearInterval(timer);
    });
  } catch (err) {
    next(err);
  }
});

export default router;
