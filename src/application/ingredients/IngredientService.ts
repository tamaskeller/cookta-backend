import { randomUUID } from "node:crypto";
import { Ingredient } from "../../domain/ingredients/Ingredient";
import type { IngredientRepository } from "../../domain/ingredients/IngredientRepository";
import { validateVariantTree } from "../../domain/ingredients/variantTree";
import { areCompatible, type Unit } from "../../domain/recipes/Unit";
import { SOURCE_LANGUAGE, type Language } from "../../domain/shared/Language";
import type { AuthUser } from "../auth/AuthUser";
import { editTexts, mergeTranslations } from "../shared/editTexts";
import { ConflictError, ForbiddenError, NotFoundError } from "../shared/errors";
import type { CreateIngredientRequest, IngredientDto, UpdateIngredientRequest } from "./dto";
import { IngredientMapper } from "./IngredientMapper";

/** The shared ingredient list: users add, admins curate (rename, complete, arrange variants) and delete. */
export class IngredientService {
  constructor(private readonly ingredients: IngredientRepository) {}

  /** Matches names in any language; answers in `language`, sorted by the names shown. */
  async list(search?: string, language: Language = SOURCE_LANGUAGE): Promise<IngredientDto[]> {
    const found = await this.ingredients.list(search?.trim() || undefined);
    return found
      .map((ingredient) => IngredientMapper.toDto(ingredient, language))
      .sort((a, b) => a.name.localeCompare(b.name, language));
  }

  /**
   * Business rule 7: users add an ingredient with a name and a category, and only admins set the
   * rest. An ingredient with a unit and a dietary class goes straight into the app's catalog, so
   * an admin has to vouch for it, its allergens above all.
   */
  async create(
    request: CreateIngredientRequest,
    user: AuthUser,
    language: Language = SOURCE_LANGUAGE,
  ): Promise<IngredientDto> {
    const { name, category, ...curated } = request;
    if (user.role !== "admin" && Object.values(curated).some((value) => value !== undefined)) {
      throw new ForbiddenError("Only admins can set more than an ingredient's name and category.");
    }
    const translations = mergeTranslations(undefined, request.translations);
    const ingredient = Ingredient.create({ id: randomUUID(), ...request, translations });
    await this.requireFreeNames(namesOf(ingredient));
    await this.requireValidTree(ingredient);
    await this.ingredients.save(ingredient);
    return IngredientMapper.toDto(ingredient, language);
  }

  async update(
    id: string,
    request: UpdateIngredientRequest,
    language: Language = SOURCE_LANGUAGE,
  ): Promise<IngredientDto> {
    const ingredient = await this.require(id);
    if (request.unit !== undefined) await this.requireUnitFitsRecipes(ingredient, request.unit);
    const namesBefore = namesOf(ingredient);
    const { name, translations, ...details } = request;
    const edited = editTexts({ texts: { name }, translations }, ingredient.details.translations, language);
    ingredient.change({ ...details, name: edited.source.name ?? undefined, translations: edited.translations });
    await this.requireFreeNames(namesOf(ingredient).filter((changed) => !namesBefore.includes(changed)), id);
    if (request.parentId !== undefined || request.unit !== undefined) await this.requireValidTree(ingredient);
    await this.ingredients.save(ingredient);
    return IngredientMapper.toDto(ingredient, language);
  }

  /** Business rule 3: an ingredient can't be deleted while a recipe uses it. */
  async delete(id: string): Promise<void> {
    await this.require(id);
    if (await this.ingredients.isInUse(id)) throw new ConflictError("This ingredient is used by a recipe.");
    if (await this.ingredients.hasVariants(id)) throw new ConflictError("Other ingredients are variants of this one.");
    await this.ingredients.delete(id);
  }

  /**
   * Business rule 6: a unit change can't leave recipes with amounts in another unit family, or
   * the app would read their "5 cloves" as "5 g". Changes within the family (g to kg) convert.
   */
  private async requireUnitFitsRecipes(ingredient: Ingredient, unit: Unit | null): Promise<void> {
    if (unit === ingredient.unit) return;
    if (unit === null) {
      if (await this.ingredients.isInUse(ingredient.id)) {
        throw new ConflictError("A recipe uses this ingredient, so it needs a unit.");
      }
      return;
    }
    if (ingredient.unit !== null && areCompatible(unit, ingredient.unit)) return;
    const misfits = (await this.ingredients.findUnitUses(ingredient.id)).filter((use) => !areCompatible(use.unit, unit));
    if (misfits.length > 0) {
      const recipes = misfits.slice(0, 3).map((use) => `"${use.recipeTitle}" (${use.unit})`).join(", ");
      const more = misfits.length > 3 ? ` and ${misfits.length - 3} more` : "";
      throw new ConflictError(`"${unit}" doesn't fit the amounts in ${recipes}${more}. Change those first.`);
    }
  }

  /** The variant rules need the whole list: the parents above and the variants below. */
  private async requireValidTree(ingredient: Ingredient): Promise<void> {
    if (ingredient.parentId === null && !(await this.ingredients.hasVariants(ingredient.id))) return;
    validateVariantTree(ingredient, await this.ingredients.list());
  }

  private async require(id: string): Promise<Ingredient> {
    const ingredient = await this.ingredients.findById(id);
    if (!ingredient) throw new NotFoundError("Ingredient not found.");
    return ingredient;
  }

  /**
   * Names are unique in every language, ignoring letter case ("Onion" and "onion" are the same):
   * a Hungarian user sees "Vöröshagyma" in the list, so nobody can add a second one.
   */
  private async requireFreeNames(names: string[], exceptId?: string): Promise<void> {
    for (const name of names) {
      if (await this.ingredients.isNameTaken(name, exceptId)) throw new ConflictError(`"${name}" already exists.`);
    }
  }
}

/** The English name and its translations. */
function namesOf(ingredient: Ingredient): string[] {
  const translated = Object.values(ingredient.details.translations).flatMap((texts) => texts?.name ?? []);
  return [ingredient.name, ...translated];
}
