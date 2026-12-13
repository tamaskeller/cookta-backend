import { createClient } from "redis";
import type { RecipeCache } from "../../application/recipes/RecipeCache";
import type { Logger } from "../logging/logger";

const LIST_KEYS = "recipes:list:*";

/**
 * The recipe list cache in Redis. If Redis is down, the API keeps working: a failed read is
 * a cache miss, and failed writes are only logged.
 */
export class RedisCache implements RecipeCache {
  private readonly client;

  constructor(url: string, private readonly logger: Logger) {
    // Without the offline queue, commands fail at once while Redis is unreachable, instead
    // of making requests wait.
    this.client = createClient({ url, disableOfflineQueue: true });
    this.client.on("error", (error: Error) => this.logger.warn({ err: error.message }, "Redis error"));
  }

  async connect(): Promise<void> {
    try {
      await this.client.connect();
      this.logger.info("Connected to Redis");
    } catch (error) {
      this.logger.warn({ err: (error as Error).message }, "Redis is unreachable; running without the cache");
    }
  }

  async disconnect(): Promise<void> {
    if (this.client.isOpen) await this.client.close();
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      if (value === null) return null;
      this.logger.debug({ key }, "Cache hit");
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    try {
      await this.client.set(key, JSON.stringify(value), { expiration: { type: "EX", value: ttlSeconds } });
    } catch (error) {
      this.logger.warn({ err: (error as Error).message }, "Couldn't write to the cache");
    }
  }

  async invalidateLists(): Promise<void> {
    try {
      for await (const keys of this.client.scanIterator({ MATCH: LIST_KEYS, COUNT: 100 })) {
        if (keys.length > 0) await this.client.del(keys);
      }
    } catch (error) {
      this.logger.warn({ err: (error as Error).message }, "Couldn't clear the cached recipe lists");
    }
  }
}
