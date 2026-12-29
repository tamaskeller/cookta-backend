import type { Ingredient } from "../../domain/ingredients/Ingredient";
import type { Language } from "../../domain/shared/Language";
import { localized } from "../shared/localize";
import type { IngredientData, IngredientDto } from "./dto";

/** Converts ingredients to DTOs in the asked language. */
export const IngredientMapper = {
  toDto(ingredient: Ingredient, language: Language): IngredientDto {
    return IngredientMapper.fromData({ id: ingredient.id, name: ingredient.name, ...ingredient.details }, language);
  },

  /** From a read model, which carries the same fields without the domain object. */
  fromData(data: IngredientData, language: Language): IngredientDto {
    return {
      id: data.id,
      name: localized(data.name, "name", data.translations, language),
      category: data.category,
      unit: data.unit,
      parentId: data.parentId,
      cuisines: data.cuisines,
      dietaryClass: data.dietaryClass,
      allergens: data.allergens,
      translations: data.translations,
    };
  },
};
