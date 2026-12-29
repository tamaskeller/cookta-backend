import type { Cuisine } from "../../domain/ingredients/Tags";
import type { Difficulty } from "../../domain/recipes/Difficulty";
import type { RecipeStep } from "../../domain/recipes/RecipeStep";
import type { Term } from "../../domain/recipes/Term";
import type { Unit } from "../../domain/recipes/Unit";
import type { Translations } from "../../domain/shared/Language";
import type { IngredientData } from "../ingredients/dto";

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
  /** In the Cookta app's catalog. */
  isPublished: boolean;
  author: { id: string; displayName: string };
  averageRating: number | null;
  ratingCount: number;
  /** The title, description and instructions in other languages. */
  translations: Translations<"title" | "description" | "instructions">;
}

export interface RecipeDetails extends RecipeSummary {
  instructions: string | null;
  term: Term | null;
  cuisines: Cuisine[];
  lines: {
    ingredient: IngredientData;
    amount: number | null;
    unit: Unit | null;
    note: string | null;
    isOptional: boolean;
    group: string | null;
    translations: Translations<"note" | "group">;
  }[];
  steps: RecipeStep[];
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
  /** Every published recipe in full: the Cookta app's catalog. */
  findCatalog(): Promise<RecipeDetails[]>;
}
