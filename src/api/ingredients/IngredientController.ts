import type { Request, Response } from "express";
import type { IngredientService } from "../../application/ingredients/IngredientService";
import { currentUser } from "../middleware/authMiddleware";

export class IngredientController {
  constructor(private readonly ingredients: IngredientService) {}

  list = async (req: Request, res: Response) => {
    res.json(await this.ingredients.list((res.locals.query as { search?: string }).search, req.language));
  };

  create = async (req: Request, res: Response) => {
    res.status(201).json(await this.ingredients.create(req.body, currentUser(req), req.language));
  };

  update = async (req: Request<{ id: string }>, res: Response) => {
    res.json(await this.ingredients.update(req.params.id, req.body, req.language));
  };

  delete = async (req: Request<{ id: string }>, res: Response) => {
    await this.ingredients.delete(req.params.id);
    res.status(204).end();
  };
}
