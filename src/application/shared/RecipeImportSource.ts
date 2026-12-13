/** A meal as an outside recipe source describes it, with free-text measures. */
export interface ImportedMeal {
  title: string;
  instructions: string;
  imageUrl: string | null;
  category: string | null;
  area: string | null;
  ingredients: { name: string; measure: string }[];
}

/**
 * Where recipes are imported from. The Communication layer implements it (MealDbClient).
 * Returns null when the meal doesn't exist; throws ExternalServiceError when the source fails.
 */
export interface RecipeImportSource {
  findMeal(mealDbId: string): Promise<ImportedMeal | null>;
}
