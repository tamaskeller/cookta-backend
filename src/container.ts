import type { Express } from "express";
import type { DataSource } from "typeorm";
import { AuthController } from "./api/auth/AuthController";
import { createApp } from "./api/app";
import { IngredientController } from "./api/ingredients/IngredientController";
import { RatingController } from "./api/ratings/RatingController";
import { RecipeController } from "./api/recipes/RecipeController";
import { AuthService } from "./application/auth/AuthService";
import { IngredientService } from "./application/ingredients/IngredientService";
import { RatingService } from "./application/ratings/RatingService";
import { RecipeCommandService } from "./application/recipes/RecipeCommandService";
import { RecipeQueryService } from "./application/recipes/RecipeQueryService";
import { NodemailerEmailSender } from "./communication/email/NodemailerEmailSender";
import { MealDbClient } from "./communication/mealdb/MealDbClient";
import { RedisCache } from "./infrastructure/cache/RedisCache";
import type { Env } from "./infrastructure/config/env";
import { createLogger, type Logger } from "./infrastructure/logging/logger";
import { createDataSource } from "./infrastructure/persistence/dataSource";
import { TypeOrmIngredientRepository } from "./infrastructure/persistence/ingredients/TypeOrmIngredientRepository";
import { TypeOrmRatingRepository } from "./infrastructure/persistence/ratings/TypeOrmRatingRepository";
import { TypeOrmRecipeReadRepository } from "./infrastructure/persistence/recipes/TypeOrmRecipeReadRepository";
import { TypeOrmRecipeRepository } from "./infrastructure/persistence/recipes/TypeOrmRecipeRepository";
import { TypeOrmUserRepository } from "./infrastructure/persistence/users/TypeOrmUserRepository";
import { BcryptPasswordHasher } from "./infrastructure/security/BcryptPasswordHasher";
import { JwtTokenService } from "./infrastructure/security/JwtTokenService";

export interface Container {
  app: Express;
  logger: Logger;
  dataSource: DataSource;
  cache: RedisCache;
}

/**
 * The composition root: the one place that creates the concrete classes and hands each
 * service its dependencies through its constructor. Everything else only knows interfaces.
 */
export function createContainer(env: Env): Container {
  const logger = createLogger({ level: env.logLevel, pretty: env.nodeEnv === "development" });

  // Infrastructure
  const dataSource = createDataSource(env.db);
  const cache = new RedisCache(env.redisUrl, logger);
  const users = new TypeOrmUserRepository(dataSource);
  const ingredients = new TypeOrmIngredientRepository(dataSource);
  const recipes = new TypeOrmRecipeRepository(dataSource);
  const recipeReads = new TypeOrmRecipeReadRepository(dataSource);
  const ratings = new TypeOrmRatingRepository(dataSource);
  const tokens = new JwtTokenService(env.jwt.secret, env.jwt.expiresIn);

  // Communication
  const email = new NodemailerEmailSender(env.smtp, logger);
  const mealDb = new MealDbClient(env.mealDbBaseUrl);

  // Application
  const authService = new AuthService(users, new BcryptPasswordHasher(), tokens, email, (error) =>
    logger.error({ err: error }, "Couldn't send the welcome email"),
  );
  const recipeCommands = new RecipeCommandService(recipes, ingredients, recipeReads, cache, mealDb);
  const recipeQueries = new RecipeQueryService(recipeReads, cache);
  const ratingService = new RatingService(ratings, recipes, users, cache);
  const ingredientService = new IngredientService(ingredients);

  // API
  const app = createApp({
    logger,
    corsOrigin: env.corsOrigin,
    tokens,
    controllers: {
      auth: new AuthController(authService),
      recipes: new RecipeController(recipeCommands, recipeQueries),
      ratings: new RatingController(ratingService),
      ingredients: new IngredientController(ingredientService),
    },
  });

  return { app, logger, dataSource, cache };
}
