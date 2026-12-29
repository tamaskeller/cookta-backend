import { Router, type RequestHandler } from "express";
import { requireAdmin } from "../middleware/authMiddleware";
import { uuidParam } from "../middleware/uuidParam";
import { validate } from "../middleware/validate";
import type { IngredientController } from "./IngredientController";
import { createIngredientSchema, ingredientSearchSchema, updateIngredientSchema } from "./ingredientSchemas";

/** /api/v1/ingredients: anyone reads, users add (a name and a category), admins curate and delete. */
export function ingredientRoutes(ingredients: IngredientController, auth: RequestHandler): Router {
  const router = Router();
  router.param("id", uuidParam);
  router.get("/", validate(ingredientSearchSchema, "query"), ingredients.list);
  router.post("/", auth, validate(createIngredientSchema), ingredients.create);
  router.patch("/:id", auth, requireAdmin, validate(updateIngredientSchema), ingredients.update);
  router.delete("/:id", auth, requireAdmin, ingredients.delete);
  return router;
}
