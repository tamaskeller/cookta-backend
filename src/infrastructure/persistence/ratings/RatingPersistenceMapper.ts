import { Rating } from "../../../domain/ratings/Rating";
import { RatingEntity } from "./RatingEntity";

export const RatingPersistenceMapper = {
  toDomain(entity: RatingEntity): Rating {
    return Rating.restore({
      id: entity.id,
      recipeId: entity.recipeId,
      userId: entity.userId,
      stars: entity.stars,
      comment: entity.comment,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  },

  toEntity(rating: Rating): RatingEntity {
    return Object.assign(new RatingEntity(), {
      id: rating.id,
      recipeId: rating.recipeId,
      userId: rating.userId,
      stars: rating.stars,
      comment: rating.comment,
      createdAt: rating.createdAt,
      updatedAt: rating.updatedAt,
    });
  },
};
