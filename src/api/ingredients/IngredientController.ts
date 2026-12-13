import type { Request, Response } from "express";
import type { IngredientService } from "../../application/ingredients/IngredientService";

export class IngredientController {
  constructor(private readonly ingredients: IngredientService) {}

  list = async (_req: Request, res: Response) => {
    res.json(await this.ingredients.list((res.locals.query as { search?: string }).search));
  };

  create = async (req: Request, res: Response) => {
    res.status(201).json(await this.ingredients.create(req.body));
  };

  update = async (req: Request<{ id: string }>, res: Response) => {
    res.json(await this.ingredients.update(req.params.id, req.body));
  };

  delete = async (req: Request<{ id: string }>, res: Response) => {
    await this.ingredients.delete(req.params.id);
    res.status(204).end();
  };
}
