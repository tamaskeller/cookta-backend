import type { Rating } from "../../domain/ratings/Rating";
import type { AuthorDto } from "../shared/dto";
import type { RatingDto } from "./dto";

export const RatingMapper = {
  toDto(rating: Rating, author: AuthorDto): RatingDto {
    return {
      id: rating.id,
      recipeId: rating.recipeId,
      author,
      stars: rating.stars,
      comment: rating.comment,
      createdAt: rating.createdAt.toISOString(),
      updatedAt: rating.updatedAt.toISOString(),
    };
  },
};
