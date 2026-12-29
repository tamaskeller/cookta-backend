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
  req.language = preferredLanguage(req.acceptsLanguages());
  res.vary("Accept-Language");
  res.setHeader("Content-Language", req.language);
  next();
};

/**
 * The first language of the client's list, most preferred first, that the catalog has. Regional
 * variants count as their language ("hu-HU" is Hungarian). `acceptsLanguages("en", "hu")` would
 * rank "hu-HU,en;q=0.9,hu;q=0.8" as English, because the exact "hu" entry replaces "hu-HU".
 */
function preferredLanguage(accepted: string[]): Language {
  for (const tag of accepted) {
    if (tag === "*") return SOURCE_LANGUAGE;
    const primary = tag.split("-")[0].toLowerCase();
    const language = LANGUAGES.find((known) => known === primary);
    if (language) return language;
  }
  return SOURCE_LANGUAGE;
}
