import { Router, type RequestHandler } from "express";
import { validate } from "../middleware/validate";
import type { AuthController } from "./AuthController";
import { loginSchema, registerSchema } from "./authSchemas";

/** /api/v1/auth: register and login are public, `me` needs a login. */
export function authRoutes(auth: AuthController, requireLogin: RequestHandler): Router {
  const router = Router();
  router.post("/register", validate(registerSchema), auth.register);
  router.post("/login", validate(loginSchema), auth.login);
  router.get("/me", requireLogin, auth.me);
  return router;
}
