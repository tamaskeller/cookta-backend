import type { ImportedMeal, RecipeImportSource } from "../../application/shared/RecipeImportSource";
import { ExternalServiceError } from "../../application/shared/errors";

const TIMEOUT_MS = 5000;

type MealDbMeal = Record<string, string | null>;

/** Reads meals from TheMealDB (https://www.themealdb.com/api.php). */
export class MealDbClient implements RecipeImportSource {
  constructor(private readonly baseUrl: string) {}

  async findMeal(mealDbId: string): Promise<ImportedMeal | null> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/lookup.php?i=${encodeURIComponent(mealDbId)}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ExternalServiceError("TheMealDB couldn't be reached. Try again later.");
    }
    if (!response.ok) throw new ExternalServiceError(`TheMealDB answered with status ${response.status}.`);

    let body: { meals: MealDbMeal[] | null };
    try {
      body = (await response.json()) as { meals: MealDbMeal[] | null };
    } catch {
      throw new ExternalServiceError("TheMealDB sent an answer that couldn't be read.");
    }
    const meal = body.meals?.[0];
    return meal ? toImportedMeal(meal) : null;
  }
}

/** TheMealDB lists up to 20 ingredients as strIngredient1…20 with strMeasure1…20. */
function toImportedMeal(meal: MealDbMeal): ImportedMeal {
  const ingredients: ImportedMeal["ingredients"] = [];
  for (let i = 1; i <= 20; i++) {
    const name = meal[`strIngredient${i}`]?.trim();
    if (name) ingredients.push({ name, measure: meal[`strMeasure${i}`]?.trim() ?? "" });
  }
  return {
    title: meal.strMeal?.trim() ?? "Untitled meal",
    instructions: meal.strInstructions?.trim() ?? "",
    imageUrl: meal.strMealThumb?.trim() || null,
    category: meal.strCategory?.trim() || null,
    area: meal.strArea?.trim() || null,
    ingredients,
  };
}
