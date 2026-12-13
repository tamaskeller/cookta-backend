import type { Ingredient } from "../../domain/ingredients/Ingredient";
import type { IngredientDto } from "./dto";

export const IngredientMapper = {
  toDto(ingredient: Ingredient): IngredientDto {
    return { id: ingredient.id, name: ingredient.name, category: ingredient.category };
  },
};
