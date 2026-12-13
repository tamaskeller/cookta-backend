import type { AuthorDto } from "../shared/dto";

export interface RateRecipeRequest {
  stars: number;
  comment?: string | null;
}

export interface RatingDto {
  id: string;
  recipeId: string;
  author: AuthorDto;
  stars: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}
