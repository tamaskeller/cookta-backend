import { In, type DataSource } from "typeorm";
import type { Recipe } from "../../../domain/recipes/Recipe";
import type { RecipeRepository } from "../../../domain/recipes/RecipeRepository";
import { RecipeEntity } from "./RecipeEntity";
import { RecipeIngredientEntity } from "./RecipeIngredientEntity";
import { RecipePersistenceMapper } from "./RecipePersistenceMapper";
import { RecipeStepEntity } from "./RecipeStepEntity";
import { RecipeStepIngredientEntity } from "./RecipeStepIngredientEntity";

/** Stores the Recipe aggregate: the recipe row, its lines and its steps, in one transaction. */
export class TypeOrmRecipeRepository implements RecipeRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findById(id: string): Promise<Recipe | null> {
    const recipe = await this.dataSource.getRepository(RecipeEntity).findOneBy({ id });
    if (!recipe) return null;
    const lines = await this.dataSource.getRepository(RecipeIngredientEntity).findBy({ recipeId: id });
    const steps = await this.dataSource.getRepository(RecipeStepEntity).findBy({ recipeId: id });
    const stepIngredients = steps.length === 0 ? [] : await this.dataSource
      .getRepository(RecipeStepIngredientEntity)
      .findBy({ stepId: In(steps.map((step) => step.id)) });
    return RecipePersistenceMapper.toDomain({ recipe, lines, steps, stepIngredients });
  }

  async exists(id: string): Promise<boolean> {
    return this.dataSource.getRepository(RecipeEntity).existsBy({ id });
  }

  async save(recipe: Recipe): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.save(RecipePersistenceMapper.toEntity(recipe));
      // Lines and steps are replaced as a whole, like the aggregate changes them. Deleting a
      // step deletes its ingredients with it (ON DELETE CASCADE).
      await manager.delete(RecipeIngredientEntity, { recipeId: recipe.id });
      await manager.delete(RecipeStepEntity, { recipeId: recipe.id });
      await manager.insert(RecipeIngredientEntity, RecipePersistenceMapper.toLineEntities(recipe));
      const steps = RecipePersistenceMapper.toStepEntities(recipe);
      if (steps.length > 0) await manager.insert(RecipeStepEntity, steps);
      const stepIngredients = RecipePersistenceMapper.toStepIngredientEntities(recipe);
      if (stepIngredients.length > 0) await manager.insert(RecipeStepIngredientEntity, stepIngredients);
    });
  }

  async delete(id: string): Promise<void> {
    // The database deletes the lines, steps and ratings with it (ON DELETE CASCADE).
    await this.dataSource.getRepository(RecipeEntity).delete({ id });
  }
}
