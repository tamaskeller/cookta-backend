import type { Ingredient } from "./Ingredient";

export interface IngredientRepository {
  findById(id: string): Promise<Ingredient | null>;
  findByIds(ids: string[]): Promise<Ingredient[]>;
  /** Ignores letter case: "Onion" finds "onion". */
  findByName(name: string): Promise<Ingredient | null>;
  list(search?: string): Promise<Ingredient[]>;
  /** Whether any recipe line or step uses it (business rule 3). */
  isInUse(id: string): Promise<boolean>;
  /** Whether other ingredients are variants of it. */
  hasVariants(id: string): Promise<boolean>;
  save(ingredient: Ingredient): Promise<void>;
  delete(id: string): Promise<void>;
}
