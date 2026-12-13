import type { DataSource } from "typeorm";
import type { Recipe } from "../../../domain/recipes/Recipe";
import type { RecipeRepository } from "../../../domain/recipes/RecipeRepository";
import { RecipeEntity } from "./RecipeEntity";
import { RecipeIngredientEntity } from "./RecipeIngredientEntity";
import { RecipePersistenceMapper } from "./RecipePersistenceMapper";

/** Stores the Recipe aggregate: the recipe row and all its lines, in one transaction. */
export class TypeOrmRecipeRepository implements RecipeRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findById(id: string): Promise<Recipe | null> {
    const entity = await this.dataSource.getRepository(RecipeEntity).findOneBy({ id });
    if (!entity) return null;
    const lines = await this.dataSource.getRepository(RecipeIngredientEntity).findBy({ recipeId: id });
    return RecipePersistenceMapper.toDomain(entity, lines);
  }

  async exists(id: string): Promise<boolean> {
    return this.dataSource.getRepository(RecipeEntity).existsBy({ id });
  }

  async save(recipe: Recipe): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.save(RecipePersistenceMapper.toEntity(recipe));
      // The lines are replaced as a whole, like the aggregate changes them.
      await manager.delete(RecipeIngredientEntity, { recipeId: recipe.id });
      await manager.insert(RecipeIngredientEntity, RecipePersistenceMapper.toLineEntities(recipe));
    });
  }

  async delete(id: string): Promise<void> {
    // The database deletes the lines and ratings with it (ON DELETE CASCADE).
    await this.dataSource.getRepository(RecipeEntity).delete({ id });
  }
}
