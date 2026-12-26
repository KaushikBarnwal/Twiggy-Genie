import { AppError } from "../utils/errors.js";

export type UserDiet = "veg" | "jain" | "eggetarian" | "nonveg";
export type DishVegType = "veg" | "egg" | "nonveg";

const ALLERGEN_ALIASES: Record<string, string> = {
  peanut: "peanut",
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  tree_nut: "tree_nut",
  tree_nuts: "tree_nut",
  "tree nut": "tree_nut",
  "tree nuts": "tree_nut",
  treenut: "tree_nut",
  treenuts: "tree_nut",
  nuts: "tree_nut",
  nut: "tree_nut",
  gluten: "gluten",
  wheat: "gluten",
  soy: "soy",
  soya: "soy",
  dairy: "dairy",
  milk: "dairy",
  lactose: "dairy",
  egg: "egg",
  eggs: "egg",
  shellfish: "shellfish",
  prawn: "shellfish",
  prawns: "shellfish",
  shrimp: "shellfish",
  crab: "shellfish",
  lobster: "shellfish",
};

const ALLERGEN_MULTI_ALIASES: Record<string, string[]> = {
  nuts: ["peanut", "tree_nut"],
  nut: ["peanut", "tree_nut"],
  "nut allergy": ["peanut", "tree_nut"],
};

export function normalizeAllergen(input: string): string {
  const cleaned = input.trim().toLowerCase().replace(/\s+/g, " ");
  return ALLERGEN_ALIASES[cleaned] ?? cleaned;
}

export function normalizeAllergens(list: string[]): string[] {
  const result: string[] = [];
  for (const raw of list) {
    const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
    if (!cleaned) continue;
    const expanded = ALLERGEN_MULTI_ALIASES[cleaned];
    if (expanded) {
      result.push(...expanded);
    } else {
      result.push(ALLERGEN_ALIASES[cleaned] ?? cleaned);
    }
  }
  return [...new Set(result)];
}

export function findAllergenOverlap(
  userAllergens: string[],
  dishAllergens: string[]
): string[] {
  const userSet = new Set(normalizeAllergens(userAllergens));
  if (userSet.size === 0) return [];
  const dishNorm = normalizeAllergens(dishAllergens);
  return dishNorm.filter((a) => userSet.has(a));
}

export function isDishAllowedForDiet(
  diet: UserDiet,
  dish: { vegType: DishVegType; jainFriendly: boolean }
): { allowed: boolean; reason?: string } {
  switch (diet) {
    case "jain":
      if (dish.vegType !== "veg" || !dish.jainFriendly) {
        return {
          allowed: false,
          reason: `Dish is not Jain-friendly (veg_type=${dish.vegType}, jain_friendly=${dish.jainFriendly}).`,
        };
      }
      return { allowed: true };
    case "veg":
      if (dish.vegType !== "veg") {
        return {
          allowed: false,
          reason: `Dish violates vegetarian diet (veg_type=${dish.vegType}).`,
        };
      }
      return { allowed: true };
    case "eggetarian":
      if (dish.vegType === "nonveg") {
        return {
          allowed: false,
          reason: `Dish violates eggetarian diet (veg_type=${dish.vegType}).`,
        };
      }
      return { allowed: true };
    case "nonveg":
      return { allowed: true };
  }
}

export function assertDishSafeForUser(
  user: { diet: UserDiet; allergens: string[] },
  dish: {
    id: string;
    name: string;
    vegType: DishVegType;
    jainFriendly: boolean;
    allergens: string[];
  }
): void {
  const dietCheck = isDishAllowedForDiet(user.diet, dish);
  if (!dietCheck.allowed) {
    throw new AppError(
      "DIET_VIOLATION",
      `Cannot add "${dish.name}" (${dish.id}): ${dietCheck.reason}`,
      422,
      {
        dish_id: dish.id,
        dish_name: dish.name,
        user_diet: user.diet,
        dish_veg_type: dish.vegType,
        jain_friendly: dish.jainFriendly,
        safe_alternatives_hint: true,
      }
    );
  }

  const overlaps = findAllergenOverlap(user.allergens, dish.allergens);
  if (overlaps.length > 0) {
    throw new AppError(
      "ALLERGEN_BLOCKED",
      `Cannot add "${dish.name}" (${dish.id}): contains your allergen(s): ${overlaps.join(", ")}.`,
      422,
      {
        dish_id: dish.id,
        dish_name: dish.name,
        blocked_allergens: overlaps,
        safe_alternatives_hint: true,
      }
    );
  }
}
