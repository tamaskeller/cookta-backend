import type { Ingredient } from "../../domain/ingredients/Ingredient";
import type { IngredientCategory } from "../../domain/ingredients/IngredientCategory";
import type { Allergen, Cuisine, DietaryClass } from "../../domain/ingredients/Tags";
import type { Unit } from "../../domain/recipes/Unit";
import type { Translations } from "../../domain/shared/Language";
import type { TranslationsInput } from "../shared/editTexts";

/** Everything but the name; each field is optional when creating or changing an ingredient. */
interface IngredientFields {
  category?: IngredientCategory;
  unit?: Unit | null;
  parentId?: string | null;
  cuisines?: Cuisine[];
  dietaryClass?: DietaryClass | null;
  allergens?: Allergen[];
  /** The name in other languages; `name` itself is English. */
  translations?: TranslationsInput<"name">;
}

export interface CreateIngredientRequest extends IngredientFields {
  name: string;
}

export interface UpdateIngredientRequest extends IngredientFields {
  name?: string;
}

export interface IngredientDto {
  id: string;
  name: string;
  category: IngredientCategory;
  /** The default unit; null until an admin completes the ingredient. */
  unit: Unit | null;
  /** The ingredient this one is a variant of. */
  parentId: string | null;
  cuisines: Cuisine[];
  dietaryClass: DietaryClass | null;
  allergens: Allergen[];
  /** The name in every other language, whichever one `name` is in. */
  translations: Translations<"name">;
}

/** An ingredient's fields as plain data, the shape the read side loads. */
export type IngredientData = Pick<Ingredient, "id" | "name"> & Ingredient["details"];
