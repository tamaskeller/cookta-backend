import type { Request, Response } from "express";
import type { RecipeCommandService } from "../../application/recipes/RecipeCommandService";
import type { RecipeQueryService } from "../../application/recipes/RecipeQueryService";
import type { RecipeSearchQuery } from "../../application/recipes/dto";
import { currentUser } from "../middleware/authMiddleware";

/** Turns HTTP requests into recipe service calls and their results into responses. No business logic. */
export class RecipeController {
  constructor(
    private readonly commands: RecipeCommandService,
    private readonly queries: RecipeQueryService,
  ) {}

  list = async (req: Request, res: Response) => {
    res.json(await this.queries.list(res.locals.query as RecipeSearchQuery, req.language));
  };

  catalog = async (req: Request, res: Response) => {
    res.json(await this.queries.catalog(req.language));
  };

  get = async (req: Request<{ id: string }>, res: Response) => {
    res.json(await this.queries.get(req.params.id, req.language));
  };

  create = async (req: Request, res: Response) => {
    res.status(201).json(await this.commands.create(req.body, currentUser(req), req.language));
  };

  update = async (req: Request<{ id: string }>, res: Response) => {
    res.json(await this.commands.update(req.params.id, req.body, currentUser(req), req.language));
  };

  setPublished = async (req: Request<{ id: string }>, res: Response) => {
    res.json(await this.commands.setPublished(req.params.id, req.body.isPublished, currentUser(req), req.language));
  };

  delete = async (req: Request<{ id: string }>, res: Response) => {
    await this.commands.delete(req.params.id, currentUser(req));
    res.status(204).end();
  };

  importFromMealDb = async (req: Request, res: Response) => {
    res.status(201).json(await this.commands.importFromMealDb(req.body.mealDbId, currentUser(req), req.language));
  };
}
