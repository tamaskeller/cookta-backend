import type { Ingredient } from "../../domain/ingredients/Ingredient";
import type { IngredientData, IngredientDto } from "./dto";

export const IngredientMapper = {
  toDto(ingredient: Ingredient): IngredientDto {
    return IngredientMapper.fromData({ id: ingredient.id, name: ingredient.name, ...ingredient.details });
  },

  /** From a read model, which carries the same fields without the domain object. */
  fromData(data: IngredientData): IngredientDto {
    return {
      id: data.id,
      name: data.name,
      category: data.category,
      unit: data.unit,
      parentId: data.parentId,
      cuisines: data.cuisines,
      dietaryClass: data.dietaryClass,
      allergens: data.allergens,
    };
  },
};
