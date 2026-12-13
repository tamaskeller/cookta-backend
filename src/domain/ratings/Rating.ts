import { DomainError } from "../errors/DomainError";

/** A user's 1–5 star rating of a recipe. A separate aggregate: it refers to the recipe by ID. */
export class Rating {
  private constructor(
    readonly id: string,
    readonly recipeId: string,
    readonly userId: string,
    private _stars: number,
    private _comment: string | null,
    readonly createdAt: Date,
    private _updatedAt: Date,
  ) {}

  static create(params: {
    id: string;
    recipeId: string;
    userId: string;
    stars: number;
    comment: string | null;
    now: Date;
  }): Rating {
    const rating = new Rating(params.id, params.recipeId, params.userId, 0, null, params.now, params.now);
    rating.change(params.stars, params.comment, params.now);
    return rating;
  }

  static restore(params: {
    id: string;
    recipeId: string;
    userId: string;
    stars: number;
    comment: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): Rating {
    return new Rating(
      params.id, params.recipeId, params.userId, params.stars, params.comment, params.createdAt, params.updatedAt,
    );
  }

  get stars(): number {
    return this._stars;
  }

  get comment(): string | null {
    return this._comment;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  /** Business rule 1: rating again replaces the earlier stars and comment. */
  change(stars: number, comment: string | null, now: Date): void {
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new DomainError("A rating is 1–5 whole stars.");
    this._stars = stars;
    this._comment = comment?.trim() || null;
    this._updatedAt = now;
  }
}
