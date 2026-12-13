import type { Translations } from "../shared/Language";
import type { Unit } from "./Unit";

/** One line of a recipe's ingredient list. It belongs to the Recipe aggregate. */
export interface RecipeIngredient {
  readonly ingredientId: string;
  /** Empty means "to taste". */
  readonly amount: number | null;
  readonly unit: Unit | null;
  readonly note: string | null;
  readonly isOptional: boolean;
  /** For example "Topping". Lines with the same group are listed together. */
  readonly group: string | null;
  /** The note and group in other languages. */
  readonly translations?: Translations<"note" | "group">;
}
