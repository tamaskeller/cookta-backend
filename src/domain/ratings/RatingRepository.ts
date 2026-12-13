import type { Rating } from "./Rating";

export interface RatingRepository {
  findById(id: string): Promise<Rating | null>;
  findByRecipeAndUser(recipeId: string, userId: string): Promise<Rating | null>;
  listByRecipe(recipeId: string): Promise<Rating[]>;
  save(rating: Rating): Promise<void>;
  delete(id: string): Promise<void>;
}
