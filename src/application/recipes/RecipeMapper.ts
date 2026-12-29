import { randomUUID } from "node:crypto";
import type { RecipeContent } from "../../domain/recipes/Recipe";
import type { Language } from "../../domain/shared/Language";
import { IngredientMapper } from "../ingredients/IngredientMapper";
import { mergeTranslations } from "../shared/editTexts";
import { localized } from "../shared/localize";
import type { CreateRecipeRequest, RecipeDto, RecipeIngredientInput, RecipeStepInput, RecipeSummaryDto } from "./dto";
import type { RecipeDetails, RecipeSummary } from "./RecipeReadRepository";

/** Converts between recipe read models, requests and DTOs; DTOs come in the asked language. */
export const RecipeMapper = {
  toSummaryDto(summary: RecipeSummary, language: Language): RecipeSummaryDto {
    return {
      id: summary.id,
      title: localized(summary.title, "title", summary.translations, language),
      description: localized(summary.description, "description", summary.translations, language),
      servings: summary.servings,
      totalTimeMinutes: summary.totalTimeMinutes,
      difficulty: summary.difficulty,
      imageUrl: summary.imageUrl,
      isPublished: summary.isPublished,
      author: { id: summary.author.id, displayName: summary.author.displayName },
      averageRating: summary.averageRating === null ? null : Math.round(summary.averageRating * 10) / 10,
      ratingCount: summary.ratingCount,
    };
  },

  toDto(details: RecipeDetails, language: Language): RecipeDto {
    return {
      ...RecipeMapper.toSummaryDto(details, language),
      instructions: localized(details.instructions, "instructions", details.translations, language),
      term: details.term,
      cuisines: details.cuisines,
      ingredients: details.lines.map((line) => ({
        ingredient: IngredientMapper.fromData(line.ingredient, language),
        amount: line.amount,
        unit: line.unit,
        note: localized(line.note, "note", line.translations, language),
        isOptional: line.isOptional,
        group: localized(line.group, "group", line.translations, language),
        translations: line.translations,
      })),
      steps: details.steps.map((step) => ({
        id: step.id,
        description: localized(step.description, "description", step.translations, language),
        tips: localized(step.tips, "tips", step.translations, language),
        activeSeconds: step.activeSeconds,
        waitingSeconds: step.waitingSeconds,
        ingredients: step.ingredients.map((ingredient) => ({
          ingredientId: ingredient.ingredientId,
          amount: ingredient.amount,
          unit: ingredient.unit,
        })),
        translations: step.translations ?? {},
      })),
      translations: details.translations,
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
      translations: mergeTranslations(undefined, request.translations),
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
      translations: mergeTranslations(undefined, input.translations),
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
      translations: mergeTranslations(undefined, input.translations),
    }));
  },
};
