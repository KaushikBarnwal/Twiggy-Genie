import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { updateUserProfile } from "../services/auth.service.js";
import { SUPPORTED_CITIES } from "../utils/city-defaults.js";

const router = Router();
router.use(requireAuth);

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  city: z.string().min(1).max(60).optional(),
  address: z.string().min(1).max(200).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]).optional(),
  allergens: z.array(z.string()).optional(),
  default_budget: z.number().int().positive().max(100000).optional(),
});

router.get("/", (req, res) => {
  res.json({
    ok: true,
    user: req.user,
    supported_cities: SUPPORTED_CITIES,
  });
});

router.put("/", async (req, res, next) => {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    const user = await updateUserProfile(req.user!.id, {
      name: parsed.name,
      city: parsed.city,
      address: parsed.address,
      lat: parsed.lat,
      lng: parsed.lng,
      diet: parsed.diet,
      allergens: parsed.allergens,
      defaultBudget: parsed.default_budget,
    });
    res.json({ ok: true, user });
  } catch (err) {
    next(err);
  }
});

export default router;
