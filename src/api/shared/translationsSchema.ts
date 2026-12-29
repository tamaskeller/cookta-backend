import Joi, { type SchemaMap, type StringSchema } from "joi";
import { TRANSLATED_LANGUAGES } from "../../domain/shared/Language";

/** `translations` in a request: the given text fields per language, where null or "" removes one. */
export function translationsSchema(fields: Record<string, StringSchema>) {
  const texts: SchemaMap = {};
  for (const [name, schema] of Object.entries(fields)) texts[name] = schema.allow(null, "");
  return Joi.object(Object.fromEntries(TRANSLATED_LANGUAGES.map((language) => [language, Joi.object(texts)])));
}
