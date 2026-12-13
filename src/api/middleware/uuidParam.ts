import type { RequestParamHandler } from "express";
import { NotFoundError } from "../../application/shared/errors";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An `:id` that isn't a UUID can't name anything, so it answers 404 before reaching the database. */
export const uuidParam: RequestParamHandler = (_req, _res, next, id: string) => {
  if (!UUID.test(id)) throw new NotFoundError("Not found.");
  next();
};
