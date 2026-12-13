import type { RequestHandler } from "express";
import type { ObjectSchema } from "joi";

/** The request didn't match its Joi schema. Answered with 400 VALIDATION_ERROR. */
export class RequestValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RequestValidationError";
  }
}

/**
 * Checks the body or the query against a Joi schema before the controller runs. The cleaned
 * value (trimmed, defaults filled, unknown fields dropped) replaces the body; a cleaned query
 * goes to `res.locals.query`, because Express 5 doesn't allow replacing `req.query`.
 */
export function validate(schema: ObjectSchema, source: "body" | "query" = "body"): RequestHandler {
  return (req, res, next) => {
    const { value, error } = schema.validate(req[source] ?? {}, { stripUnknown: true, convert: true });
    if (error) throw new RequestValidationError(error.details[0]?.message ?? error.message);
    if (source === "body") req.body = value;
    else res.locals.query = value;
    next();
  };
}
