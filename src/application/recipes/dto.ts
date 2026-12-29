import type { Cuisine } from "../../domain/ingredients/Tags";
import type { Difficulty } from "../../domain/recipes/Difficulty";
import type { Term } from "../../domain/recipes/Term";
import type { Unit } from "../../domain/recipes/Unit";
import type { Translations } from "../../domain/shared/Language";
import type { IngredientDto } from "../ingredients/dto";
import type { TranslationsInput } from "../shared/editTexts";
import type { AuthorDto } from "../shared/dto";

// Requests. Texts are English, and `translations` carries them in other languages.

export interface RecipeIngredientInput {
  ingredientId: string;
  amount?: number | null;
  unit?: Unit | null;
  note?: string | null;
  isOptional?: boolean;
  group?: string | null;
  translations?: TranslationsInput<"note" | "group">;
}

export interface StepIngredientInput {
  ingredientId: string;
  amount?: number | null;
  unit?: Unit | null;
}

export interface RecipeStepInput {
  description: string;
  tips?: string | null;
  activeSeconds?: number | null;
  waitingSeconds?: number | null;
  ingredients?: StepIngredientInput[];
  translations?: TranslationsInput<"description" | "tips">;
}

/** A recipe needs `instructions`, `steps`, or both. */
export interface CreateRecipeRequest {
  title: string;
  instructions?: string | null;
  description?: string | null;
  servings?: number | null;
  totalTimeMinutes?: number | null;
  difficulty?: Difficulty | null;
  term?: Term | null;
  cuisines?: Cuisine[];
  imageUrl?: string | null;
  ingredients: RecipeIngredientInput[];
  steps?: RecipeStepInput[];
  translations?: TranslationsInput<"title" | "description" | "instructions">;
}

/** Only the fields sent change. `ingredients` or `steps`, if sent, replace all of them. */
export type UpdateRecipeRequest = Partial<CreateRecipeRequest>;

export interface RecipeSearchQuery {
  search?: string;
  page: number;
  pageSize: number;
}

export interface ImportRecipeRequest {
  mealDbId: string;
}

export interface PublicationRequest {
  isPublished: boolean;
}

// Responses. Texts come in the asked language; `translations` always holds all of them, so an
// editor can show the languages side by side.

export interface RecipeSummaryDto {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  totalTimeMinutes: number | null;
  difficulty: Difficulty | null;
  imageUrl: string | null;
  /** In the Cookta app's catalog; only admins change it. */
  isPublished: boolean;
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
  translations: Translations<"note" | "group">;
}

export interface StepIngredientDto {
  ingredientId: string;
  amount: number | null;
  unit: Unit | null;
}

export interface RecipeStepDto {
  id: string;
  description: string;
  tips: string | null;
  activeSeconds: number | null;
  waitingSeconds: number | null;
  ingredients: StepIngredientDto[];
  translations: Translations<"description" | "tips">;
}

export interface RecipeDto extends RecipeSummaryDto {
  instructions: string | null;
  term: Term | null;
  cuisines: Cuisine[];
  ingredients: RecipeIngredientDto[];
  steps: RecipeStepDto[];
  translations: Translations<"title" | "description" | "instructions">;
  createdAt: string;
  updatedAt: string;
}
