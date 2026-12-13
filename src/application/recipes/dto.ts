import type { Difficulty } from "../../domain/recipes/Difficulty";
import type { Unit } from "../../domain/recipes/Unit";
import type { IngredientDto } from "../ingredients/dto";
import type { AuthorDto } from "../shared/dto";

// Requests

export interface RecipeIngredientInput {
  ingredientId: string;
  amount?: number | null;
  unit?: Unit | null;
  note?: string | null;
  isOptional?: boolean;
  group?: string | null;
}

export interface CreateRecipeRequest {
  title: string;
  instructions: string;
  description?: string | null;
  servings?: number | null;
  totalTimeMinutes?: number | null;
  difficulty?: Difficulty | null;
  imageUrl?: string | null;
  ingredients: RecipeIngredientInput[];
}

/** Only the fields sent change. `ingredients`, if sent, replaces all lines. */
export type UpdateRecipeRequest = Partial<CreateRecipeRequest>;

export interface RecipeSearchQuery {
  search?: string;
  page: number;
  pageSize: number;
}

export interface ImportRecipeRequest {
  mealDbId: string;
}

// Responses

export interface RecipeSummaryDto {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  totalTimeMinutes: number | null;
  difficulty: Difficulty | null;
  imageUrl: string | null;
  author: AuthorDto;
  averageRating: number | null;
  ratingCount: number;
}

export interface RecipeIngredientDto {
  ingredient: IngredientDto;
  amount: number | null;
  unit: Unit | null;
  note: string | null;
  isOptional: boolean;
  group: string | null;
}

export interface RecipeDto extends RecipeSummaryDto {
  instructions: string;
  ingredients: RecipeIngredientDto[];
  createdAt: string;
  updatedAt: string;
}
