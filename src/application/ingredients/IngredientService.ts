import { randomUUID } from "node:crypto";
import { Ingredient } from "../../domain/ingredients/Ingredient";
import type { IngredientRepository } from "../../domain/ingredients/IngredientRepository";
import { ConflictError, NotFoundError } from "../shared/errors";
import type { CreateIngredientRequest, IngredientDto, UpdateIngredientRequest } from "./dto";
import { IngredientMapper } from "./IngredientMapper";

/** The shared ingredient list: users add, admins rename and delete. */
export class IngredientService {
  constructor(private readonly ingredients: IngredientRepository) {}

  async list(search?: string): Promise<IngredientDto[]> {
    const found = await this.ingredients.list(search?.trim() || undefined);
    return found.map(IngredientMapper.toDto);
  }

  async create(request: CreateIngredientRequest): Promise<IngredientDto> {
    await this.requireFreeName(request.name);
    const ingredient = Ingredient.create({ id: randomUUID(), name: request.name, category: request.category ?? "other" });
    await this.ingredients.save(ingredient);
    return IngredientMapper.toDto(ingredient);
  }

  async update(id: string, request: UpdateIngredientRequest): Promise<IngredientDto> {
    const ingredient = await this.require(id);
    if (request.name !== undefined) await this.requireFreeName(request.name, id);
    ingredient.change(request);
    await this.ingredients.save(ingredient);
    return IngredientMapper.toDto(ingredient);
  }

  /** Business rule 3: an ingredient can't be deleted while a recipe uses it. */
  async delete(id: string): Promise<void> {
    await this.require(id);
    if (await this.ingredients.isInUse(id)) throw new ConflictError("This ingredient is used by a recipe.");
    await this.ingredients.delete(id);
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
