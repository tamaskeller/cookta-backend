import { Router, type RequestHandler } from "express";
import { requireAdmin } from "../middleware/authMiddleware";
import { uuidParam } from "../middleware/uuidParam";
import type { RatingController } from "./RatingController";

/** /api/v1/ratings: removing a rating is moderation, for admins only. */
export function ratingRoutes(ratings: RatingController, auth: RequestHandler): Router {
  const router = Router();
  router.param("id", uuidParam);
  router.delete("/:id", auth, requireAdmin, ratings.delete);
  return router;
}
