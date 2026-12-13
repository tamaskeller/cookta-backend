import Joi from "joi";
import { DIFFICULTIES } from "../../domain/recipes/Difficulty";
import { UNITS } from "../../domain/recipes/Unit";

const line = Joi.object({
  ingredientId: Joi.string().uuid().required(),
  amount: Joi.number().positive().allow(null),
  unit: Joi.string().valid(...UNITS).allow(null),
  note: Joi.string().trim().max(200).allow(null, ""),
  isOptional: Joi.boolean(),
  group: Joi.string().trim().max(100).allow(null, ""),
});

const fields = {
  title: Joi.string().trim().min(1).max(200),
  instructions: Joi.string().trim().min(1),
  description: Joi.string().trim().allow(null, ""),
  servings: Joi.number().integer().min(1).allow(null),
  totalTimeMinutes: Joi.number().integer().min(1).allow(null),
  difficulty: Joi.string().valid(...DIFFICULTIES).allow(null),
  imageUrl: Joi.string().uri().max(500).allow(null, ""),
  ingredients: Joi.array().items(line).min(1),
};

export const createRecipeSchema = Joi.object({
  ...fields,
  title: fields.title.required(),
  instructions: fields.instructions.required(),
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
