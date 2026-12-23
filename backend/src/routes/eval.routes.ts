import { Router } from "express";
import { z } from "zod";
import { createEvalUserAndToken } from "../services/auth.service.js";

const router = Router();

const evalTokenSchema = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string()).default([]),
  city: z.string().min(1).max(60),
  budget: z.number().int().positive().max(100000).default(500),
});

/**
 * Required grader contract:
 * POST /api/eval/token -> creates fresh user with profile, returns { token }
 */
router.post("/token", async (req, res, next) => {
  try {
    const parsed = evalTokenSchema.parse(req.body);
    const { token, user } = await createEvalUserAndToken(parsed);
    res.status(201).json({
      token,
      user: {
        id: user.id,
        diet: user.diet,
        allergens: user.allergens,
        city: user.city,
        default_budget: user.defaultBudget,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
