import type { IngredientCategory } from "../../domain/ingredients/IngredientCategory";

export interface CreateIngredientRequest {
  name: string;
  category?: IngredientCategory;
}

export interface UpdateIngredientRequest {
  name?: string;
  category?: IngredientCategory;
}

export interface IngredientDto {
  id: string;
  name: string;
  category: IngredientCategory;
}
