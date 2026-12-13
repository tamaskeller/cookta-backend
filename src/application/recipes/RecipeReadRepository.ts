import type { Difficulty } from "../../domain/recipes/Difficulty";
import type { Unit } from "../../domain/recipes/Unit";
import type { IngredientCategory } from "../../domain/ingredients/IngredientCategory";

// Read models: plain objects already shaped for responses, with names and average ratings
// joined in. Only the query side uses them.

export interface RecipeSummary {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  totalTimeMinutes: number | null;
  difficulty: Difficulty | null;
  imageUrl: string | null;
  author: { id: string; displayName: string };
  averageRating: number | null;
  ratingCount: number;
}

export interface RecipeDetails extends RecipeSummary {
  instructions: string;
  lines: {
    ingredient: { id: string; name: string; category: IngredientCategory };
    amount: number | null;
    unit: Unit | null;
    note: string | null;
    isOptional: boolean;
    group: string | null;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Page<T> {
  items: T[];
  totalItems: number;
}

/** Reads recipes in the shapes the API needs. Infrastructure implements it with SQL. */
export interface RecipeReadRepository {
  search(query: { search: string | null; page: number; pageSize: number }): Promise<Page<RecipeSummary>>;
  findDetails(id: string): Promise<RecipeDetails | null>;
}
