import Joi from "joi";
import { INGREDIENT_CATEGORIES } from "../../domain/ingredients/IngredientCategory";

const name = Joi.string().trim().min(1).max(100);
const category = Joi.string().valid(...INGREDIENT_CATEGORIES);

export const createIngredientSchema = Joi.object({ name: name.required(), category });

export const updateIngredientSchema = Joi.object({ name, category })
  .min(1)
  .messages({ "object.min": "Send at least one field to change." });

export const ingredientSearchSchema = Joi.object({ search: Joi.string().trim().max(100).allow("") });
