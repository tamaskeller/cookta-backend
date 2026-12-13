import { DomainError } from "../errors/DomainError";
import type { Unit } from "../recipes/Unit";
import type { Translations } from "../shared/Language";
import type { IngredientCategory } from "./IngredientCategory";
import { distinct, type Allergen, type Cuisine, type DietaryClass } from "./Tags";

/** What an ingredient says about itself besides its name. */
export interface IngredientDetails {
  category: IngredientCategory;
  /** The default unit. It fixes the unit family the ingredient is measured in. */
  unit: Unit | null;
  /** The more general ingredient this one is a variant of, for example "Red onion" of "Onion". */
  parentId: string | null;
  cuisines: Cuisine[];
  dietaryClass: DietaryClass | null;
  allergens: Allergen[];
  /** The name in other languages. */
  translations: Translations<"name">;
}

const NO_DETAILS: IngredientDetails = {
  category: "other",
  unit: null,
  parentId: null,
  cuisines: [],
  dietaryClass: null,
  allergens: [],
  translations: {},
};

/**
 * An entry of the shared ingredient list. Users add ingredients with just a name; admins
 * complete the rest, which the app needs before it shows the ingredient.
 */
export class Ingredient {
  private constructor(
    readonly id: string,
    private _name: string,
    private _details: IngredientDetails,
  ) {}

  static create(params: { id: string; name: string } & Partial<IngredientDetails>): Ingredient {
    const { id, name, ...details } = params;
    const ingredient = new Ingredient(id, Ingredient.validatedName(name), { ...NO_DETAILS });
    ingredient.change(details);
    return ingredient;
  }

  static restore(params: { id: string; name: string } & IngredientDetails): Ingredient {
    const { id, name, ...details } = params;
    return new Ingredient(id, name, details);
  }

  get name(): string {
    return this._name;
  }

  get details(): Readonly<IngredientDetails> {
    return this._details;
  }

  get category(): IngredientCategory {
    return this._details.category;
  }

  get unit(): Unit | null {
    return this._details.unit;
  }

  get parentId(): string | null {
    return this._details.parentId;
  }

  /**
   * Changes only the given fields. Admins rename and curate (user story 7). Whether a new
   * parent fits the variant tree is checked by `validateVariantTree`, which sees the others.
   */
  change(changes: { name?: string } & Partial<IngredientDetails>): void {
    const { name, ...details } = changes;
    if (name !== undefined) this._name = Ingredient.validatedName(name);
    const defined = Object.fromEntries(Object.entries(details).filter(([, value]) => value !== undefined));
    const next = { ...this._details, ...defined };
    if (next.parentId === this.id) throw new DomainError("An ingredient can't be its own variant.");
    this._details = { ...next, cuisines: distinct(next.cuisines), allergens: distinct(next.allergens) };
  }

  private static validatedName(name: string): string {
    const trimmed = name.trim();
    if (trimmed.length === 0) throw new DomainError("An ingredient needs a name.");
    return trimmed;
  }
}
