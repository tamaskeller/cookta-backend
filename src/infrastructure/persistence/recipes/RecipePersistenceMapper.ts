import { randomUUID } from "node:crypto";
import { Recipe } from "../../../domain/recipes/Recipe";
import { RecipeEntity } from "./RecipeEntity";
import { RecipeIngredientEntity } from "./RecipeIngredientEntity";

/** Converts between the Recipe aggregate and its rows: one recipe and its lines. */
export const RecipePersistenceMapper = {
  toDomain(entity: RecipeEntity, lines: RecipeIngredientEntity[]): Recipe {
    return Recipe.restore({
      id: entity.id,
      authorId: entity.authorId,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      content: {
        title: entity.title,
        instructions: entity.instructions,
        description: entity.description,
        servings: entity.servings,
        totalTimeMinutes: entity.totalTimeMinutes,
        difficulty: entity.difficulty,
        imageUrl: entity.imageUrl,
        lines: [...lines]
          .sort((a, b) => a.position - b.position)
          .map((line) => ({
            ingredientId: line.ingredientId,
            amount: line.amount,
            unit: line.unit,
            note: line.note,
            isOptional: line.isOptional,
            group: line.groupName,
          })),
      },
    });
  },

  toEntity(recipe: Recipe): RecipeEntity {
    const { content } = recipe;
    return Object.assign(new RecipeEntity(), {
      id: recipe.id,
      authorId: recipe.authorId,
      title: content.title,
      description: content.description,
      instructions: content.instructions,
      servings: content.servings,
      totalTimeMinutes: content.totalTimeMinutes,
      difficulty: content.difficulty,
      imageUrl: content.imageUrl,
      createdAt: recipe.createdAt,
      updatedAt: recipe.updatedAt,
    });
  },

  toLineEntities(recipe: Recipe): RecipeIngredientEntity[] {
    return recipe.content.lines.map((line, position) =>
      Object.assign(new RecipeIngredientEntity(), {
        id: randomUUID(),
        recipeId: recipe.id,
        ingredientId: line.ingredientId,
        position,
        amount: line.amount,
        unit: line.unit,
        note: line.note,
        isOptional: line.isOptional,
        groupName: line.group,
      }),
    );
  },
};
