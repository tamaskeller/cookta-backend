import Joi from "joi";
import { CUISINES } from "../../domain/ingredients/Tags";
import { DIFFICULTIES } from "../../domain/recipes/Difficulty";
import { TERMS } from "../../domain/recipes/Term";
import { UNITS } from "../../domain/recipes/Unit";

const line = Joi.object({
  ingredientId: Joi.string().uuid().required(),
  amount: Joi.number().positive().allow(null),
  unit: Joi.string().valid(...UNITS).allow(null),
  note: Joi.string().trim().max(200).allow(null, ""),
  isOptional: Joi.boolean(),
  group: Joi.string().trim().max(100).allow(null, ""),
});

const stepIngredient = Joi.object({
  ingredientId: Joi.string().uuid().required(),
  amount: Joi.number().positive().allow(null),
  unit: Joi.string().valid(...UNITS).allow(null),
});

const seconds = Joi.number().integer().min(1).allow(null);

const step = Joi.object({
  description: Joi.string().trim().min(1).required(),
  tips: Joi.string().trim().allow(null, ""),
  activeSeconds: seconds,
  waitingSeconds: seconds,
  ingredients: Joi.array().items(stepIngredient),
});

const fields = {
  title: Joi.string().trim().min(1).max(200),
  instructions: Joi.string().trim().allow(null, ""),
  description: Joi.string().trim().allow(null, ""),
  servings: Joi.number().integer().min(1).allow(null),
  totalTimeMinutes: Joi.number().integer().min(1).allow(null),
  difficulty: Joi.string().valid(...DIFFICULTIES).allow(null),
  term: Joi.string().valid(...TERMS).allow(null),
  cuisines: Joi.array().items(Joi.string().valid(...CUISINES)).unique(),
  imageUrl: Joi.string().uri().max(500).allow(null, ""),
  ingredients: Joi.array().items(line).min(1),
  steps: Joi.array().items(step),
};

/** Instructions or steps: the Recipe aggregate checks that at least one is there. */
export const createRecipeSchema = Joi.object({
  ...fields,
  title: fields.title.required(),
  ingredients: fields.ingredients.required(),
});

/** PATCH: every field optional, but at least one must be sent. */
export const updateRecipeSchema = Joi.object(fields).min(1).messages({ "object.min": "Send at least one field to change." });

export const recipeSearchSchema = Joi.object({
  search: Joi.string().trim().max(100).allow(""),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(20),
});

export const importRecipeSchema = Joi.object({
  mealDbId: Joi.string().pattern(/^\d+$/).required().messages({ "string.pattern.base": '"mealDbId" must be a number' }),
});

export const publicationSchema = Joi.object({
  isPublished: Joi.boolean().required(),
});
