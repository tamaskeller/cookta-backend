import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Ingredient } from "./domain/ingredients/Ingredient";
import type { IngredientCategory } from "./domain/ingredients/IngredientCategory";
import type { Allergen, Cuisine, DietaryClass } from "./domain/ingredients/Tags";
import { validateVariantTree } from "./domain/ingredients/variantTree";
import type { Difficulty } from "./domain/recipes/Difficulty";
import { Recipe, type RecipeContent } from "./domain/recipes/Recipe";
import type { Term } from "./domain/recipes/Term";
import type { Unit } from "./domain/recipes/Unit";
import type { TranslatedLanguage, Translations } from "./domain/shared/Language";

// The app's catalog, loaded from `seed/*.json`. The files are copies of the Cookta app's
// mock server seed, so the real backend serves the same catalog the app was built with.

/** The JSON spells units the way the app does. */
const APP_UNITS: Record<string, Unit> = {
  gram: "g", dekagram: "dkg", kilogram: "kg", milliliter: "ml", deciliter: "dl", liter: "l",
  teaspoon: "tsp", tablespoon: "tbsp", piece: "piece", pinch: "pinch", clove: "clove",
  slice: "slice", bunch: "bunch", can: "can",
};

interface SeedIngredient {
  id: string;
  name: string;
  category: IngredientCategory;
  unit: string;
  parentId?: string;
  cuisines: Cuisine[];
  dietaryClass: DietaryClass;
  allergens: Allergen[];
  translations?: Translations<"name">;
}

interface SeedAmount {
  ingredientId: string;
  amount?: number;
  unit?: string;
}

interface SeedRecipe {
  id: string;
  title: string;
  summary: string;
  servings: number;
  difficulty: Difficulty;
  term: Term;
  totalTimeMinutes: number | null;
  cuisines: Cuisine[];
  updatedAt: string;
  /** Like the app, the seed calls the description "summary". */
  translations?: Translations<"title" | "summary">;
  ingredients: (SeedAmount & {
    note?: string;
    group?: string;
    optional?: boolean;
    translations?: Translations<"note" | "group">;
  })[];
  steps: {
    id: string;
    description: string;
    tips?: string;
    activeSeconds?: number;
    waitingSeconds?: number;
    ingredients: SeedAmount[];
    translations?: Translations<"description" | "tips">;
  }[];
}

/** A fixed namespace, so the same slug always gives the same ID. */
const CATALOG_NAMESPACE = "7d0c3c52-3f0e-4b8e-9a51-2a6f4c1b9e10";

/**
 * A name-based (version 5) UUID, as RFC 9562 defines it: the SHA-1 of the namespace and
 * the name. Node's crypto only makes random (version 4) UUIDs.
 */
export function uuidV5(name: string, namespace = CATALOG_NAMESPACE): string {
  const bytes = createHash("sha1")
    .update(Buffer.from(namespace.replace(/-/g, ""), "hex"))
    .update(name, "utf8")
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The ID of a catalog item, from its slug in the seed files ("onion", "gulyas"). It stays
 * the same when the database is reset and seeded again, so the app's local copy stays valid.
 */
export function catalogId(kind: "ingredient" | "recipe" | "step", slug: string): string {
  return uuidV5(`${kind}:${slug}`);
}

function appUnit(unit: string): Unit {
  const converted = APP_UNITS[unit];
  if (!converted) throw new Error(`The seed uses an unknown unit: "${unit}".`);
  return converted;
}

const SEED_DIR = resolve(__dirname, "../seed");

export function readCatalogFiles(): { ingredients: SeedIngredient[]; recipes: SeedRecipe[] } {
  const read = (file: string) => JSON.parse(readFileSync(resolve(SEED_DIR, file), "utf8"));
  return { ingredients: read("ingredients.json"), recipes: read("recipes.json") };
}

/** The catalog's ingredients, parents before their variants, so each can be saved in order. */
export function catalogIngredients(seed: SeedIngredient[]): Ingredient[] {
  const ingredients = seed.map((item) =>
    Ingredient.create({
      id: catalogId("ingredient", item.id),
      name: item.name,
      category: item.category,
      unit: appUnit(item.unit),
      parentId: item.parentId ? catalogId("ingredient", item.parentId) : null,
      cuisines: item.cuisines,
      dietaryClass: item.dietaryClass,
      allergens: item.allergens,
      translations: item.translations ?? {},
    }),
  );
  for (const ingredient of ingredients) validateVariantTree(ingredient, ingredients);

  const byId = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
  const level = (ingredient: Ingredient): number =>
    ingredient.parentId === null ? 0 : 1 + level(byId.get(ingredient.parentId)!);
  return [...ingredients].sort((a, b) => level(a) - level(b));
}

/**
 * The catalog's recipes, by the given author, published. In the seed an amount without a unit
 * means the ingredient's default unit; the backend stores that unit explicitly.
 */
export function catalogRecipes(seed: SeedRecipe[], ingredients: Ingredient[], authorId: string): Recipe[] {
  const unitOf = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient.unit]));
  const amount = (item: SeedAmount) => {
    const ingredientId = catalogId("ingredient", item.ingredientId);
    if (!unitOf.has(ingredientId)) throw new Error(`The seed uses an unknown ingredient: "${item.ingredientId}".`);
    if (item.amount === undefined) return { ingredientId, amount: null, unit: null };
    return { ingredientId, amount: item.amount, unit: item.unit ? appUnit(item.unit) : unitOf.get(ingredientId)! };
  };

  return seed.map((recipe) => published(
    Recipe.create({
      id: catalogId("recipe", recipe.id),
      authorId,
      now: new Date(recipe.updatedAt),
      content: {
        title: recipe.title,
        instructions: null,
        description: recipe.summary,
        servings: recipe.servings,
        totalTimeMinutes: recipe.totalTimeMinutes,
        difficulty: recipe.difficulty,
        term: recipe.term,
        cuisines: recipe.cuisines,
        imageUrl: null,
        translations: recipeTranslations(recipe.translations),
        lines: recipe.ingredients.map((line) => ({
          ...amount(line),
          note: line.note ?? null,
          isOptional: line.optional ?? false,
          group: line.group ?? null,
          translations: line.translations ?? {},
        })),
        steps: recipe.steps.map((step) => ({
          id: catalogId("step", step.id),
          description: step.description,
          tips: step.tips ?? null,
          activeSeconds: step.activeSeconds ?? null,
          waitingSeconds: step.waitingSeconds ?? null,
          ingredients: step.ingredients.map(amount),
          translations: step.translations ?? {},
        })),
      },
    }),
  ));
}

function published(recipe: Recipe): Recipe {
  recipe.setPublished(true);
  return recipe;
}

/** The seed's "summary" is the recipe's description. */
function recipeTranslations(translations: SeedRecipe["translations"] = {}): RecipeContent["translations"] {
  const result: RecipeContent["translations"] = {};
  for (const language of Object.keys(translations) as TranslatedLanguage[]) {
    const { summary, ...fields } = translations[language] ?? {};
    result[language] = { ...fields, description: summary };
  }
  return result;
}
