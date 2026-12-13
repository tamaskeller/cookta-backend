import cors from "cors";
import express, { type Express } from "express";
import type { TokenService } from "../application/auth/TokenService";
import type { Logger } from "../infrastructure/logging/logger";
import type { AuthController } from "./auth/AuthController";
import { authRoutes } from "./auth/authRoutes";
import type { IngredientController } from "./ingredients/IngredientController";
import { ingredientRoutes } from "./ingredients/ingredientRoutes";
import { catalogRoutes } from "./catalog/catalogRoutes";
import { authMiddleware } from "./middleware/authMiddleware";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { requestLogger } from "./middleware/requestLogger";
import { negotiateLanguage } from "./middleware/language";
import type { RatingController } from "./ratings/RatingController";
import { ratingRoutes } from "./ratings/ratingRoutes";
import type { RecipeController } from "./recipes/RecipeController";
import { recipeRoutes } from "./recipes/recipeRoutes";

export interface AppDependencies {
  logger: Logger;
  corsOrigin: string;
  tokens: TokenService;
  controllers: {
    auth: AuthController;
    recipes: RecipeController;
    ratings: RatingController;
    ingredients: IngredientController;
  };
}

/** Builds the Express app: middleware first, then the routes, then the 404 and error handlers. */
export function createApp({ logger, corsOrigin, tokens, controllers }: AppDependencies): Express {
  const app = express();
  const auth = authMiddleware(tokens);

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());
  app.use(requestLogger(logger));
  app.use(negotiateLanguage);

  app.use("/api/v1/auth", authRoutes(controllers.auth, auth));
  app.use("/api/v1/recipes", recipeRoutes(controllers.recipes, controllers.ratings, auth));
  app.use("/api/v1/ratings", ratingRoutes(controllers.ratings, auth));
  app.use("/api/v1/ingredients", ingredientRoutes(controllers.ingredients, auth));
  app.use("/api/v1/catalog", catalogRoutes(controllers.recipes));

  app.use(notFound);
  app.use(errorHandler(logger));
  return app;
}
