import type { Translations } from "../shared/Language";
import type { Unit } from "./Unit";

/** An ingredient used in one step, with the amount that step needs. */
export interface StepIngredient {
  readonly ingredientId: string;
  /** Empty means the step doesn't say how much. */
  readonly amount: number | null;
  readonly unit: Unit | null;
}

/** One step of a recipe's method. It belongs to the Recipe aggregate. */
export interface RecipeStep {
  readonly id: string;
  readonly description: string;
  readonly tips: string | null;
  /** Hands-on time, in seconds. */
  readonly activeSeconds: number | null;
  /** Time the dish needs without the cook (rising, simmering), in seconds. */
  readonly waitingSeconds: number | null;
  readonly ingredients: StepIngredient[];
  /** The description and tips in other languages. */
  readonly translations?: Translations<"description" | "tips">;
}
