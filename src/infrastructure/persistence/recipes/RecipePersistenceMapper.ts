import { randomUUID } from "node:crypto";
import { Recipe } from "../../../domain/recipes/Recipe";
import { RecipeEntity } from "./RecipeEntity";
import { RecipeIngredientEntity } from "./RecipeIngredientEntity";
import { RecipeStepEntity } from "./RecipeStepEntity";
import { RecipeStepIngredientEntity } from "./RecipeStepIngredientEntity";

/** The rows of one Recipe aggregate: the recipe, its lines, its steps and their ingredients. */
export interface RecipeRows {
  recipe: RecipeEntity;
  lines: RecipeIngredientEntity[];
  steps: RecipeStepEntity[];
  stepIngredients: RecipeStepIngredientEntity[];
}

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/** Converts between the Recipe aggregate and its rows. */
export const RecipePersistenceMapper = {
  toDomain({ recipe: entity, lines, steps, stepIngredients }: RecipeRows): Recipe {
    return Recipe.restore({
      id: entity.id,
      authorId: entity.authorId,
      isPublished: entity.isPublished,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      content: {
        title: entity.title,
        instructions: entity.instructions,
        description: entity.description,
        servings: entity.servings,
        totalTimeMinutes: entity.totalTimeMinutes,
        difficulty: entity.difficulty,
        term: entity.term,
        cuisines: entity.cuisines,
        imageUrl: entity.imageUrl,
        translations: entity.translations,
        lines: [...lines]
          .sort(byPosition)
          .map((line) => ({
            ingredientId: line.ingredientId,
            amount: line.amount,
            unit: line.unit,
            note: line.note,
            isOptional: line.isOptional,
            group: line.groupName,
            translations: line.translations,
          })),
        steps: [...steps].sort(byPosition).map((step) => ({
          id: step.id,
          description: step.description,
          tips: step.tips,
          activeSeconds: step.activeSeconds,
          waitingSeconds: step.waitingSeconds,
          ingredients: stepIngredients
            .filter((ingredient) => ingredient.stepId === step.id)
            .sort(byPosition)
            .map((ingredient) => ({ ingredientId: ingredient.ingredientId, amount: ingredient.amount, unit: ingredient.unit })),
          translations: step.translations,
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
      term: content.term,
      cuisines: content.cuisines,
      imageUrl: content.imageUrl,
      translations: content.translations ?? {},
      isPublished: recipe.isPublished,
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
        translations: line.translations ?? {},
      }),
    );
  },

  toStepEntities(recipe: Recipe): RecipeStepEntity[] {
    return recipe.content.steps.map((step, position) =>
      Object.assign(new RecipeStepEntity(), {
        id: step.id,
        recipeId: recipe.id,
        position,
        description: step.description,
        tips: step.tips,
        activeSeconds: step.activeSeconds,
        waitingSeconds: step.waitingSeconds,
        translations: step.translations ?? {},
      }),
    );
  },

  toStepIngredientEntities(recipe: Recipe): RecipeStepIngredientEntity[] {
    return recipe.content.steps.flatMap((step) =>
      step.ingredients.map((ingredient, position) =>
        Object.assign(new RecipeStepIngredientEntity(), {
          id: randomUUID(),
          stepId: step.id,
          ingredientId: ingredient.ingredientId,
          position,
          amount: ingredient.amount,
          unit: ingredient.unit,
        }),
      ),
    );
  },
};
