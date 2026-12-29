/** The languages the catalog is available in. */
export const LANGUAGES = ["en", "hu"] as const;

export type Language = (typeof LANGUAGES)[number];

/** The language content is written in; the other languages are translations of it. */
export const SOURCE_LANGUAGE = "en" satisfies Language;

export type TranslatedLanguage = Exclude<Language, typeof SOURCE_LANGUAGE>;

export const TRANSLATED_LANGUAGES = LANGUAGES.filter((language): language is TranslatedLanguage => language !== SOURCE_LANGUAGE);

/** Translated text fields per language, for example `{ hu: { name: "Túró" } }`. */
export type Translations<Field extends string, Text = string> = Partial<
  Record<TranslatedLanguage, Partial<Record<Field, Text>>>
>;
