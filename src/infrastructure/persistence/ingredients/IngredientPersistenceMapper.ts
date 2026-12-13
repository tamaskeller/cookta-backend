import { Ingredient } from "../../../domain/ingredients/Ingredient";
import { IngredientEntity } from "./IngredientEntity";

export const IngredientPersistenceMapper = {
  toDomain(entity: IngredientEntity): Ingredient {
    return Ingredient.restore({ id: entity.id, name: entity.name, category: entity.category });
  },

  toEntity(ingredient: Ingredient): IngredientEntity {
    return Object.assign(new IngredientEntity(), {
      id: ingredient.id,
      name: ingredient.name,
      category: ingredient.category,
    });
  },
};
