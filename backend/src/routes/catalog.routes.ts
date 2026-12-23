import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { getMenu, searchRestaurants } from "../services/catalog.service.js";

const router = Router();
router.use(requireAuth);

const searchQuerySchema = z.object({
  city: z.string().optional(),
  query: z.string().optional(),
  cuisine: z.string().optional(),
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]).optional(),
  max_price: z.coerce.number().int().positive().optional(),
  min_rating: z.coerce.number().min(0).max(5).optional(),
  max_eta_minutes: z.coerce.number().int().positive().optional(),
  open_only: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

router.get("/restaurants", async (req, res, next) => {
  try {
    const parsed = searchQuerySchema.parse(req.query);
    const results = await searchRestaurants(req.user!, {
      city: parsed.city,
      query: parsed.query,
      cuisine: parsed.cuisine,
      diet: parsed.diet,
      maxPrice: parsed.max_price,
      minRating: parsed.min_rating,
      maxEtaMinutes: parsed.max_eta_minutes,
      openOnly: parsed.open_only,
      limit: parsed.limit,
    });
    res.json({ ok: true, count: results.length, restaurants: results });
  } catch (err) {
    next(err);
  }
});

const menuQuerySchema = z.object({
  only_safe: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  max_price: z.coerce.number().int().positive().optional(),
  min_spice: z.coerce.number().int().min(1).max(5).optional(),
  max_spice: z.coerce.number().int().min(1).max(5).optional(),
  query: z.string().optional(),
});

router.get("/restaurants/:id/menu", async (req, res, next) => {
  try {
    const parsed = menuQuerySchema.parse(req.query);
    const menu = await getMenu(req.user!, {
      restaurantId: String(req.params.id),
      onlySafeForProfile: parsed.only_safe,
      maxPrice: parsed.max_price,
      minSpiceLevel: parsed.min_spice,
      maxSpiceLevel: parsed.max_spice,
      query: parsed.query,
    });
    res.json({ ok: true, ...menu });
  } catch (err) {
    next(err);
  }
});

export default router;
