import { Router, type RequestHandler } from "express";
import { requireAdmin } from "../middleware/authMiddleware";
import type { RatingController } from "../ratings/RatingController";
import { rateRecipeSchema } from "../ratings/ratingSchemas";
import { uuidParam } from "../middleware/uuidParam";
import { validate } from "../middleware/validate";
import type { RecipeController } from "./RecipeController";
import { createRecipeSchema, importRecipeSchema, publicationSchema, recipeSearchSchema, updateRecipeSchema } from "./recipeSchemas";

/** /api/v1/recipes: reading is public, writing needs a login (`auth`). */
export function recipeRoutes(recipes: RecipeController, ratings: RatingController, auth: RequestHandler): Router {
  const router = Router();
  router.param("id", uuidParam);

  router.get("/", validate(recipeSearchSchema, "query"), recipes.list);
  router.post("/", auth, validate(createRecipeSchema), recipes.create);
  router.post("/import", auth, validate(importRecipeSchema), recipes.importFromMealDb);
  router.get("/:id", recipes.get);
  router.patch("/:id", auth, validate(updateRecipeSchema), recipes.update);
  router.delete("/:id", auth, recipes.delete);
  // Whether the recipe is in the Cookta app's catalog; only admins decide.
  router.put("/:id/publication", auth, requireAdmin, validate(publicationSchema), recipes.setPublished);

  router.get("/:id/ratings", ratings.list);
  // "me" is the caller, taken from the login token, like /auth/me.
  router.put("/:id/ratings/me", auth, validate(rateRecipeSchema), ratings.rate);

  return router;
}
