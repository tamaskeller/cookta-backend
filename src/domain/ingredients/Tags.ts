// Catalog tags. The values are the same raw values the app uses.

export const CUISINES = [
  "hungarian", "centralEuropean", "italian", "french", "mediterranean", "middleEastern",
  "indian", "eastAsian", "southeastAsian", "mexican", "american", "other",
] as const;

export type Cuisine = (typeof CUISINES)[number];

export const DIETARY_CLASSES = ["plantBased", "vegetarian", "meatOrFish"] as const;

export type DietaryClass = (typeof DIETARY_CLASSES)[number];

/** The 14 allergens EU law requires to be labelled. */
export const ALLERGENS = [
  "gluten", "crustaceans", "eggs", "fish", "peanuts", "soybeans", "milk", "treeNuts",
  "celery", "mustard", "sesame", "sulphites", "lupin", "molluscs",
] as const;

export type Allergen = (typeof ALLERGENS)[number];

/** Removes duplicates and keeps the order the values were given in. */
export function distinct<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}
