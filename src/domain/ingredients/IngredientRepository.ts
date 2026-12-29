import type { Unit } from "../recipes/Unit";
import type { Ingredient } from "./Ingredient";

/** A recipe that measures an ingredient in `unit`. */
export interface UnitUse {
  recipeTitle: string;
  unit: Unit;
}

export interface IngredientRepository {
  findById(id: string): Promise<Ingredient | null>;
  findByIds(ids: string[]): Promise<Ingredient[]>;
  /** By the English name, ignoring letter case: "Onion" finds "onion". */
  findByName(name: string): Promise<Ingredient | null>;
  /** Whether an ingredient other than `exceptId` has this name in any language, ignoring letter case. */
  isNameTaken(name: string, exceptId?: string): Promise<boolean>;
  list(search?: string): Promise<Ingredient[]>;
  /** Whether any recipe line or step uses it (business rule 3). */
  isInUse(id: string): Promise<boolean>;
  /** The units recipes measure it in, on their lines and in their steps, with the recipes' titles. */
  findUnitUses(id: string): Promise<UnitUse[]>;
  /** Whether other ingredients are variants of it. */
  hasVariants(id: string): Promise<boolean>;
  save(ingredient: Ingredient): Promise<void>;
  delete(id: string): Promise<void>;
}
