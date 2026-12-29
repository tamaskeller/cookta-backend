import type { RequestHandler } from "express";
import { LANGUAGES, SOURCE_LANGUAGE, type Language } from "../../domain/shared/Language";

declare global {
  namespace Express {
    interface Request {
      /** The language to answer in. Set by `negotiateLanguage` on every request. */
      language: Language;
    }
  }
}

/**
 * Picks the response language from the `Accept-Language` header: Hungarian or English, and
 * English when the client asks for neither. Catalog texts are translated; error messages
 * stay English.
 */
export const negotiateLanguage: RequestHandler = (req, res, next) => {
  req.language = (req.acceptsLanguages(...LANGUAGES) || SOURCE_LANGUAGE) as Language;
  res.vary("Accept-Language");
  res.setHeader("Content-Language", req.language);
  next();
};
