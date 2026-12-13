import { randomUUID } from "node:crypto";
import { Rating } from "../../domain/ratings/Rating";
import type { RatingRepository } from "../../domain/ratings/RatingRepository";
import type { RecipeRepository } from "../../domain/recipes/RecipeRepository";
import type { UserRepository } from "../../domain/users/UserRepository";
import type { AuthUser } from "../auth/AuthUser";
import type { RecipeCache } from "../recipes/RecipeCache";
import { NotFoundError } from "../shared/errors";
import type { RateRecipeRequest, RatingDto } from "./dto";
import { RatingMapper } from "./RatingMapper";

export class RatingService {
  constructor(
    private readonly ratings: RatingRepository,
    private readonly recipes: RecipeRepository,
    private readonly users: UserRepository,
    private readonly cache: RecipeCache,
  ) {}

  async list(recipeId: string): Promise<RatingDto[]> {
    await this.requireRecipe(recipeId);
    const ratings = await this.ratings.listByRecipe(recipeId);
    const users = await this.users.findByIds([...new Set(ratings.map((rating) => rating.userId))]);
    const names = new Map(users.map((user) => [user.id, user.displayName]));
    return ratings.map((rating) =>
      RatingMapper.toDto(rating, { id: rating.userId, displayName: names.get(rating.userId) ?? "Unknown" }),
    );
  }

  /** Business rule 1: one rating per user per recipe; rating again replaces it. */
  async rate(recipeId: string, request: RateRecipeRequest, user: AuthUser): Promise<RatingDto> {
    await this.requireRecipe(recipeId);
    const now = new Date();
    const comment = request.comment ?? null;
    let rating = await this.ratings.findByRecipeAndUser(recipeId, user.id);
    if (rating) {
      rating.change(request.stars, comment, now);
    } else {
      rating = Rating.create({ id: randomUUID(), recipeId, userId: user.id, stars: request.stars, comment, now });
    }
    await this.ratings.save(rating);
    await this.cache.invalidateLists(); // the lists show average ratings
    const author = await this.users.findById(user.id);
    return RatingMapper.toDto(rating, { id: user.id, displayName: author?.displayName ?? "Unknown" });
  }

  /** Moderation (user story 8); only admins reach this. */
  async delete(id: string): Promise<void> {
    const rating = await this.ratings.findById(id);
    if (!rating) throw new NotFoundError("Rating not found.");
    await this.ratings.delete(id);
    await this.cache.invalidateLists();
  }

  private async requireRecipe(recipeId: string): Promise<void> {
    if (!(await this.recipes.exists(recipeId))) throw new NotFoundError("Recipe not found.");
  }
}
