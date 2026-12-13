import type { Request, RequestHandler } from "express";
import type { AuthUser } from "../../application/auth/AuthUser";
import type { TokenService } from "../../application/auth/TokenService";
import { ForbiddenError, UnauthorizedError } from "../../application/shared/errors";

declare global {
  namespace Express {
    interface Request {
      /** Set by authMiddleware on protected routes. */
      user?: AuthUser;
    }
  }
}

/** Protects a route: without a valid `Authorization: Bearer <token>` header it answers 401. */
export function authMiddleware(tokens: TokenService): RequestHandler {
  return (req, _res, next) => {
    const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
    const user = scheme === "Bearer" && token ? tokens.verify(token) : null;
    if (!user) throw new UnauthorizedError("Login required: send a valid token.");
    req.user = user;
    next();
  };
}

/** Lets only admins through (403 for everyone else). Runs after authMiddleware. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== "admin") throw new ForbiddenError("Only admins can do this.");
  next();
};

/** The logged-in user of a route behind authMiddleware. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
}
