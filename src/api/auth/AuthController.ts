import type { Request, Response } from "express";
import type { AuthService } from "../../application/auth/AuthService";
import { currentUser } from "../middleware/authMiddleware";

export class AuthController {
  constructor(private readonly auth: AuthService) {}

  register = async (req: Request, res: Response) => {
    res.status(201).json(await this.auth.register(req.body));
  };

  login = async (req: Request, res: Response) => {
    res.json(await this.auth.login(req.body));
  };

  me = async (req: Request, res: Response) => {
    res.json(await this.auth.me(currentUser(req).id));
  };
}
