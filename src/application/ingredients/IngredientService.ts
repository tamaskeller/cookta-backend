import { randomUUID } from "node:crypto";
import { Ingredient } from "../../domain/ingredients/Ingredient";
import type { IngredientRepository } from "../../domain/ingredients/IngredientRepository";
import { validateVariantTree } from "../../domain/ingredients/variantTree";
import { SOURCE_LANGUAGE, type Language } from "../../domain/shared/Language";
import { ConflictError, NotFoundError } from "../shared/errors";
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

  async create(request: CreateIngredientRequest, language: Language = SOURCE_LANGUAGE): Promise<IngredientDto> {
    await this.requireFreeName(request.name);
    const ingredient = Ingredient.create({ id: randomUUID(), ...request });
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
    if (request.name !== undefined) await this.requireFreeName(request.name, id);
    ingredient.change(request);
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

  /** Names are unique, ignoring letter case ("Onion" and "onion" are the same). */
  private async requireFreeName(name: string, exceptId?: string): Promise<void> {
    const existing = await this.ingredients.findByName(name.trim());
    if (existing && existing.id !== exceptId) throw new ConflictError(`"${existing.name}" already exists.`);
  }
}
