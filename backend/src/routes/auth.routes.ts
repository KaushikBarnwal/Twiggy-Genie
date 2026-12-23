import { Router } from "express";
import { z } from "zod";
import { loginUser, signupUser } from "../services/auth.service.js";

const router = Router();

const dietSchema = z.enum(["veg", "jain", "eggetarian", "nonveg"]);

const signupSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  city: z.string().min(1).max(60).optional(),
  address: z.string().min(1).max(200).optional(),
  diet: dietSchema.optional(),
  allergens: z.array(z.string()).optional(),
  default_budget: z.number().int().positive().max(100000).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post("/signup", async (req, res, next) => {
  try {
    const parsed = signupSchema.parse(req.body);
    const result = await signupUser({
      name: parsed.name,
      email: parsed.email,
      password: parsed.password,
      city: parsed.city,
      address: parsed.address,
      diet: parsed.diet,
      allergens: parsed.allergens,
      defaultBudget: parsed.default_budget,
    });
    res.status(201).json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const result = await loginUser(parsed);
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;
