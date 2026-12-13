import type { ErrorRequestHandler, RequestHandler } from "express";
import { QueryFailedError } from "typeorm";
import type { ErrorDto } from "../../application/shared/dto";
import {
  ConflictError,
  ExternalServiceError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../application/shared/errors";
import { DomainError } from "../../domain/errors/DomainError";
import type { Logger } from "../../infrastructure/logging/logger";
import { RequestValidationError } from "./validate";

/** Unknown routes answer 404 in the shared error format. */
export const notFound: RequestHandler = () => {
  throw new NotFoundError("This endpoint doesn't exist.");
};

/**
 * The central error handler: every error ends here and leaves as
 * `{ "error": { "code", "message" } }` with the matching status code.
 */
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (error, _req, res, _next) => {
    const [status, code, message] = classify(error);
    if (status === 500) logger.error({ err: error }, "Unexpected error");
    const body: ErrorDto = { error: { code, message } };
    res.status(status).json(body);
  };
}

function classify(error: unknown): [number, string, string] {
  if (error instanceof RequestValidationError || error instanceof DomainError) {
    return [400, "VALIDATION_ERROR", error.message];
  }
  // A body that isn't valid JSON (raised by express.json()).
  if (isBodyParseError(error)) return [400, "VALIDATION_ERROR", "The request body isn't valid JSON."];
  if (error instanceof UnauthorizedError) return [401, "UNAUTHORIZED", error.message];
  if (error instanceof ForbiddenError) return [403, "FORBIDDEN", error.message];
  if (error instanceof NotFoundError) return [404, "NOT_FOUND", error.message];
  if (error instanceof ConflictError) return [409, "CONFLICT", error.message];
  if (error instanceof ExternalServiceError) return [502, "EXTERNAL_SERVICE_ERROR", error.message];
  // Constraint violations the services didn't catch first, e.g. two requests at once.
  const pgCode = error instanceof QueryFailedError ? (error.driverError as { code?: string }).code : undefined;
  if (pgCode === "23505") return [409, "CONFLICT", "This already exists."];
  if (pgCode === "23503") return [409, "CONFLICT", "Something else still refers to this."];
  return [500, "INTERNAL_ERROR", "Something went wrong on our side."];
}

function isBodyParseError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { type?: string }).type === "entity.parse.failed";
}
