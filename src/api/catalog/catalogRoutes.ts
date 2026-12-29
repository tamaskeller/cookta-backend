import { Router } from "express";
import type { RecipeController } from "../recipes/RecipeController";

/** /api/v1/catalog: the public, read-only catalog the Cookta app mirrors into its local database. */
export function catalogRoutes(recipes: RecipeController): Router {
  const router = Router();
  router.get("/recipes", recipes.catalog);
  return router;
}
