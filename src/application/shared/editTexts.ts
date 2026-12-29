import {
  SOURCE_LANGUAGE,
  TRANSLATED_LANGUAGES,
  type Language,
  type Translations,
} from "../../domain/shared/Language";

/** Translations in a request, for example `{ hu: { name: "Túró" } }`. A null or empty text removes one. */
export type TranslationsInput<Field extends string> = Translations<Field, string | null>;

type Texts<Field extends string> = Partial<Record<Field, string | null>>;

/** `current` with the sent translations on top. The ones a request doesn't mention stay. */
export function mergeTranslations<Field extends string>(
  current: Translations<Field> | undefined,
  sent: TranslationsInput<Field> | undefined,
): Translations<Field> {
  const merged: Translations<Field> = {};
  for (const language of TRANSLATED_LANGUAGES) {
    const texts = Object.entries({ ...current?.[language], ...sent?.[language] }).filter(([, text]) => text);
    if (texts.length > 0) merged[language] = Object.fromEntries(texts) as Partial<Record<Field, string>>;
  }
  return merged;
}

/**
 * Sorts the texts of a PATCH into English texts and translations.
 *
 * A client edits the text it was shown: with `Accept-Language: hu` that is the Hungarian
 * translation if there is one, so sending back a Hungarian response never overwrites the
 * English. To edit both languages, a client reads and writes in English and sends the Hungarian
 * texts in `translations`. A text that is cleared is cleared in every language.
 */
export function editTexts<Field extends string>(
  sent: { texts: Texts<Field>; translations: TranslationsInput<Field> | undefined },
  current: Translations<Field> | undefined,
  language: Language,
): { source: Texts<Field>; translations: Translations<Field> } {
  const source: Texts<Field> = {};
  let translations = mergeTranslations(current, sent.translations);
  for (const [field, text] of Object.entries(sent.texts) as [Field, string | null | undefined][]) {
    const shown = language === SOURCE_LANGUAGE ? undefined : current?.[language]?.[field];
    // Sent back as it was shown: no edit, so a new text for it in `translations` stands.
    if (text === undefined || (shown !== undefined && text === shown)) continue;
    const only = (value: string | null) => ({ [field]: value }) as Texts<Field>;
    if (!text) {
      source[field] = text;
      const cleared = Object.fromEntries(TRANSLATED_LANGUAGES.map((translated) => [translated, only(null)]));
      translations = mergeTranslations(translations, cleared as TranslationsInput<Field>);
    } else if (shown !== undefined) {
      translations = mergeTranslations(translations, { [language]: only(text) } as TranslationsInput<Field>);
    } else {
      source[field] = text;
    }
  }
  return { source, translations };
}
