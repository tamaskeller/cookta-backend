import { SOURCE_LANGUAGE, type Language, type Translations } from "../../domain/shared/Language";

/**
 * A text field in the asked language: its translation, or the English text when there's no
 * translation (or when English was asked for). An empty field stays empty.
 */
export function localized<Text extends string | null, Field extends string>(
  text: Text,
  field: Field,
  translations: Translations<Field> | undefined,
  language: Language,
): Text {
  if (text === null || language === SOURCE_LANGUAGE) return text;
  return (translations?.[language]?.[field] ?? text) as Text;
}
