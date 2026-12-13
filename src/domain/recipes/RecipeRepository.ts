import type { Recipe } from "./Recipe";

/** Stores and loads Recipe aggregates: a recipe always together with its lines. */
export interface RecipeRepository {
  findById(id: string): Promise<Recipe | null>;
  exists(id: string): Promise<boolean>;
  save(recipe: Recipe): Promise<void>;
  delete(id: string): Promise<void>;
}
