import type { DataSource, Repository } from "typeorm";
import type { Rating } from "../../../domain/ratings/Rating";
import type { RatingRepository } from "../../../domain/ratings/RatingRepository";
import { RatingEntity } from "./RatingEntity";
import { RatingPersistenceMapper } from "./RatingPersistenceMapper";

export class TypeOrmRatingRepository implements RatingRepository {
  private readonly repository: Repository<RatingEntity>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(RatingEntity);
  }

  async findById(id: string): Promise<Rating | null> {
    const entity = await this.repository.findOneBy({ id });
    return entity && RatingPersistenceMapper.toDomain(entity);
  }

  async findByRecipeAndUser(recipeId: string, userId: string): Promise<Rating | null> {
    const entity = await this.repository.findOneBy({ recipeId, userId });
    return entity && RatingPersistenceMapper.toDomain(entity);
  }

  async listByRecipe(recipeId: string): Promise<Rating[]> {
    const entities = await this.repository.find({ where: { recipeId }, order: { updatedAt: "DESC" } });
    return entities.map(RatingPersistenceMapper.toDomain);
  }

  async save(rating: Rating): Promise<void> {
    await this.repository.save(RatingPersistenceMapper.toEntity(rating));
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete({ id });
  }
}
