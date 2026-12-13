import { randomUUID } from "node:crypto";
import type { RecipeContent } from "../../domain/recipes/Recipe";
import { IngredientMapper } from "../ingredients/IngredientMapper";
import type { CreateRecipeRequest, RecipeDto, RecipeIngredientInput, RecipeStepInput, RecipeSummaryDto } from "./dto";
import type { RecipeDetails, RecipeSummary } from "./RecipeReadRepository";

/** Converts between recipe read models, requests and DTOs. */
export const RecipeMapper = {
  toSummaryDto(summary: RecipeSummary): RecipeSummaryDto {
    return {
      id: summary.id,
      title: summary.title,
      description: summary.description,
      servings: summary.servings,
      totalTimeMinutes: summary.totalTimeMinutes,
      difficulty: summary.difficulty,
      imageUrl: summary.imageUrl,
      author: { id: summary.author.id, displayName: summary.author.displayName },
      averageRating: summary.averageRating === null ? null : Math.round(summary.averageRating * 10) / 10,
      ratingCount: summary.ratingCount,
    };
  },

  toDto(details: RecipeDetails): RecipeDto {
    return {
      ...RecipeMapper.toSummaryDto(details),
      instructions: details.instructions,
      term: details.term,
      cuisines: details.cuisines,
      ingredients: details.lines.map((line) => ({
        ingredient: IngredientMapper.fromData(line.ingredient),
        amount: line.amount,
        unit: line.unit,
        note: line.note,
        isOptional: line.isOptional,
        group: line.group,
      })),
      steps: details.steps.map((step) => ({
        id: step.id,
        description: step.description,
        tips: step.tips,
        activeSeconds: step.activeSeconds,
        waitingSeconds: step.waitingSeconds,
        ingredients: step.ingredients.map((ingredient) => ({
          ingredientId: ingredient.ingredientId,
          amount: ingredient.amount,
          unit: ingredient.unit,
        })),
      })),
      createdAt: details.createdAt.toISOString(),
      updatedAt: details.updatedAt.toISOString(),
    };
  },

  toContent(request: CreateRecipeRequest): RecipeContent {
    return {
      title: request.title,
      instructions: request.instructions ?? null,
      description: request.description ?? null,
      servings: request.servings ?? null,
      totalTimeMinutes: request.totalTimeMinutes ?? null,
      difficulty: request.difficulty ?? null,
      term: request.term ?? null,
      cuisines: request.cuisines ?? [],
      imageUrl: request.imageUrl ?? null,
      lines: RecipeMapper.toLines(request.ingredients),
      steps: RecipeMapper.toSteps(request.steps ?? []),
    };
  },

  /** New steps get new IDs: a sent list replaces the recipe's steps. */
  toSteps(inputs: RecipeStepInput[]): RecipeContent["steps"] {
    return inputs.map((input) => ({
      id: randomUUID(),
      description: input.description,
      tips: input.tips ?? null,
      activeSeconds: input.activeSeconds ?? null,
      waitingSeconds: input.waitingSeconds ?? null,
      ingredients: (input.ingredients ?? []).map((ingredient) => ({
        ingredientId: ingredient.ingredientId,
        amount: ingredient.amount ?? null,
        unit: ingredient.unit ?? null,
      })),
    }));
  },

  toLines(inputs: RecipeIngredientInput[]): RecipeContent["lines"] {
    return inputs.map((input) => ({
      ingredientId: input.ingredientId,
      amount: input.amount ?? null,
      unit: input.unit ?? null,
      note: input.note ?? null,
      isOptional: input.isOptional ?? false,
      group: input.group ?? null,
    }));
  },
};
