/** A cache for recipe lists. Infrastructure implements it with Redis (RedisCache). */
export interface RecipeCache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  /** Forgets every cached recipe list, after anything that changes them. */
  invalidateLists(): Promise<void>;
}
