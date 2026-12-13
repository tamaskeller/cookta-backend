import type { Request, Response } from "express";
import type { RatingService } from "../../application/ratings/RatingService";
import { currentUser } from "../middleware/authMiddleware";

export class RatingController {
  constructor(private readonly ratings: RatingService) {}

  list = async (req: Request<{ id: string }>, res: Response) => {
    res.json(await this.ratings.list(req.params.id));
  };

  /** PUT: sets the caller's rating, creating it or replacing the earlier one. */
  rate = async (req: Request<{ id: string }>, res: Response) => {
    res.json(await this.ratings.rate(req.params.id, req.body, currentUser(req)));
  };

  delete = async (req: Request<{ id: string }>, res: Response) => {
    await this.ratings.delete(req.params.id);
    res.status(204).end();
  };
}
