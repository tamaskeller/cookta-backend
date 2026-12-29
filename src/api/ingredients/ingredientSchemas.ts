import Joi from "joi";
import { INGREDIENT_CATEGORIES } from "../../domain/ingredients/IngredientCategory";
import { ALLERGENS, CUISINES, DIETARY_CLASSES } from "../../domain/ingredients/Tags";
import { UNITS } from "../../domain/recipes/Unit";
import { translationsSchema } from "../shared/translationsSchema";

const name = Joi.string().trim().min(1).max(100);
const fields = {
  category: Joi.string().valid(...INGREDIENT_CATEGORIES),
  unit: Joi.string().valid(...UNITS).allow(null),
  parentId: Joi.string().uuid().allow(null),
  cuisines: Joi.array().items(Joi.string().valid(...CUISINES)).unique(),
  dietaryClass: Joi.string().valid(...DIETARY_CLASSES).allow(null),
  allergens: Joi.array().items(Joi.string().valid(...ALLERGENS)).unique(),
  translations: translationsSchema({ name }),
};

export const createIngredientSchema = Joi.object({ name: name.required(), ...fields });

export const updateIngredientSchema = Joi.object({ name, ...fields })
  .min(1)
  .messages({ "object.min": "Send at least one field to change." });

export const ingredientSearchSchema = Joi.object({ search: Joi.string().trim().max(100).allow("") });
