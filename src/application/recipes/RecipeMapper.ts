import type { RecipeContent } from "../../domain/recipes/Recipe";
import type { CreateRecipeRequest, RecipeDto, RecipeIngredientInput, RecipeSummaryDto } from "./dto";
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
      ingredients: details.lines.map((line) => ({
        ingredient: { id: line.ingredient.id, name: line.ingredient.name, category: line.ingredient.category },
        amount: line.amount,
        unit: line.unit,
        note: line.note,
        isOptional: line.isOptional,
        group: line.group,
      })),
      createdAt: details.createdAt.toISOString(),
      updatedAt: details.updatedAt.toISOString(),
    };
  },

  toContent(request: CreateRecipeRequest): RecipeContent {
    return {
      title: request.title,
      instructions: request.instructions,
      description: request.description ?? null,
      servings: request.servings ?? null,
      totalTimeMinutes: request.totalTimeMinutes ?? null,
      difficulty: request.difficulty ?? null,
      imageUrl: request.imageUrl ?? null,
      lines: RecipeMapper.toLines(request.ingredients),
    };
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
