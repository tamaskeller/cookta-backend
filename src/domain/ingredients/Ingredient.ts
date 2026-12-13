import { DomainError } from "../errors/DomainError";
import type { IngredientCategory } from "./IngredientCategory";

/** An entry of the shared ingredient list. */
export class Ingredient {
  private constructor(
    readonly id: string,
    private _name: string,
    private _category: IngredientCategory,
  ) {}

  static create(params: { id: string; name: string; category: IngredientCategory }): Ingredient {
    return new Ingredient(params.id, Ingredient.validatedName(params.name), params.category);
  }

  static restore(params: { id: string; name: string; category: IngredientCategory }): Ingredient {
    return new Ingredient(params.id, params.name, params.category);
  }

  get name(): string {
    return this._name;
  }

  get category(): IngredientCategory {
    return this._category;
  }

  /** Admins rename or recategorise duplicates (user story 7). */
  change(changes: { name?: string; category?: IngredientCategory }): void {
    if (changes.name !== undefined) this._name = Ingredient.validatedName(changes.name);
    if (changes.category !== undefined) this._category = changes.category;
  }

  private static validatedName(name: string): string {
    const trimmed = name.trim();
    if (trimmed.length === 0) throw new DomainError("An ingredient needs a name.");
    return trimmed;
  }
}
