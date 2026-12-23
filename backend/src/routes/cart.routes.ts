import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import {
  addToCart,
  clearCart,
  setCartItemQuantity,
  viewCart,
} from "../services/cart.service.js";

const router = Router();
router.use(requireAuth);

const addItemSchema = z.object({
  dish_id: z.string().min(1),
  quantity: z.number().int().min(1).max(50).default(1),
  replace_cart: z.boolean().optional(),
});

const updateItemSchema = z.object({
  quantity: z.number().int().min(0).max(50),
});

router.get("/", async (req, res, next) => {
  try {
    const cart = await viewCart(req.user!);
    res.json({ ok: true, cart });
  } catch (err) {
    next(err);
  }
});

router.post("/items", async (req, res, next) => {
  try {
    const parsed = addItemSchema.parse(req.body);
    const cart = await addToCart(req.user!, {
      dishId: parsed.dish_id,
      quantity: parsed.quantity,
      replaceCart: parsed.replace_cart,
    });
    res.json({ ok: true, cart });
  } catch (err) {
    next(err);
  }
});

router.patch("/items/:dishId", async (req, res, next) => {
  try {
    const parsed = updateItemSchema.parse(req.body);
    const cart = await setCartItemQuantity(
      req.user!,
      String(req.params.dishId),
      parsed.quantity
    );
    res.json({ ok: true, cart });
  } catch (err) {
    next(err);
  }
});

router.delete("/", async (req, res, next) => {
  try {
    const cart = await clearCart(req.user!);
    res.json({ ok: true, cart });
  } catch (err) {
    next(err);
  }
});

export default router;
