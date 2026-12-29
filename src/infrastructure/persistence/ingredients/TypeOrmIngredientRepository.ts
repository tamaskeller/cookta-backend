import { In, type DataSource, type Repository } from "typeorm";
import type { Ingredient } from "../../../domain/ingredients/Ingredient";
import type { IngredientRepository, UnitUse } from "../../../domain/ingredients/IngredientRepository";
import { escapeLike } from "../sql";
import { RecipeIngredientEntity } from "../recipes/RecipeIngredientEntity";
import { RecipeStepIngredientEntity } from "../recipes/RecipeStepIngredientEntity";
import { IngredientEntity } from "./IngredientEntity";
import { IngredientPersistenceMapper } from "./IngredientPersistenceMapper";

export class TypeOrmIngredientRepository implements IngredientRepository {
  private readonly repository: Repository<IngredientEntity>;
  private readonly lines: Repository<RecipeIngredientEntity>;
  private readonly stepIngredients: Repository<RecipeStepIngredientEntity>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(IngredientEntity);
    this.lines = dataSource.getRepository(RecipeIngredientEntity);
    this.stepIngredients = dataSource.getRepository(RecipeStepIngredientEntity);
  }

  async findById(id: string): Promise<Ingredient | null> {
    const entity = await this.repository.findOneBy({ id });
    return entity && IngredientPersistenceMapper.toDomain(entity);
  }

  async findByIds(ids: string[]): Promise<Ingredient[]> {
    if (ids.length === 0) return [];
    return (await this.repository.findBy({ id: In(ids) })).map(IngredientPersistenceMapper.toDomain);
  }

  async findByName(name: string): Promise<Ingredient | null> {
    const entity = await this.repository
      .createQueryBuilder("ingredient")
      .where("LOWER(ingredient.name) = LOWER(:name)", { name })
      .getOne();
    return entity && IngredientPersistenceMapper.toDomain(entity);
  }

  async isNameTaken(name: string, exceptId?: string): Promise<boolean> {
    const query = this.repository.createQueryBuilder("ingredient").where(
      `(LOWER(ingredient.name) = LOWER(:name) OR EXISTS (
         SELECT 1 FROM jsonb_each(ingredient.translations) t WHERE LOWER(t.value->>'name') = LOWER(:name)))`,
      { name },
    );
    if (exceptId !== undefined) query.andWhere("ingredient.id <> :exceptId", { exceptId });
    return query.getExists();
  }

  async list(search?: string): Promise<Ingredient[]> {
    const query = this.repository.createQueryBuilder("ingredient").orderBy("ingredient.name", "ASC");
    if (search) {
      // The English name or a translated one.
      query.where(
        `ingredient.name ILIKE :pattern OR EXISTS (
           SELECT 1 FROM jsonb_each(ingredient.translations) t WHERE t.value->>'name' ILIKE :pattern)`,
        { pattern: `%${escapeLike(search)}%` },
      );
    }
    return (await query.getMany()).map(IngredientPersistenceMapper.toDomain);
  }

  async isInUse(id: string): Promise<boolean> {
    return (await this.lines.existsBy({ ingredientId: id })) || this.stepIngredients.existsBy({ ingredientId: id });
  }

  async findUnitUses(id: string): Promise<UnitUse[]> {
    return this.repository.query(
      `SELECT DISTINCT r.title AS "recipeTitle", used.unit
       FROM (
         SELECT ri.recipe_id, ri.unit FROM recipe_ingredients ri WHERE ri.ingredient_id = $1
         UNION ALL
         SELECT s.recipe_id, si.unit
         FROM recipe_step_ingredients si JOIN recipe_steps s ON s.id = si.step_id WHERE si.ingredient_id = $1
       ) used JOIN recipes r ON r.id = used.recipe_id
       WHERE used.unit IS NOT NULL ORDER BY r.title, used.unit`,
      [id],
    );
  }

  async hasVariants(id: string): Promise<boolean> {
    return this.repository.existsBy({ parentId: id });
  }

  async save(ingredient: Ingredient): Promise<void> {
    await this.repository.save(IngredientPersistenceMapper.toEntity(ingredient));
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete({ id });
  }
}
