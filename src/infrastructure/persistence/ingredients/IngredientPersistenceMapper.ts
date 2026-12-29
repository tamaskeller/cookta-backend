import { Ingredient } from "../../../domain/ingredients/Ingredient";
import { IngredientEntity } from "./IngredientEntity";

export const IngredientPersistenceMapper = {
  toDomain(entity: IngredientEntity): Ingredient {
    return Ingredient.restore({
      id: entity.id,
      name: entity.name,
      category: entity.category,
      unit: entity.unit,
      parentId: entity.parentId,
      cuisines: entity.cuisines,
      dietaryClass: entity.dietaryClass,
      allergens: entity.allergens,
      translations: entity.translations,
    });
  },

  toEntity(ingredient: Ingredient): IngredientEntity {
    return Object.assign(new IngredientEntity(), { id: ingredient.id, name: ingredient.name, ...ingredient.details });
  },
};
