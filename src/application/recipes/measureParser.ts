import type { Unit } from "../../domain/recipes/Unit";

const UNIT_WORDS: Record<string, Unit> = {
  g: "g", gr: "g", gram: "g", grams: "g",
  dkg: "dkg",
  kg: "kg", kilogram: "kg", kilograms: "kg",
  ml: "ml", dl: "dl", l: "l", litre: "l", liter: "l",
  tsp: "tsp", teaspoon: "tsp", teaspoons: "tsp",
  tbsp: "tbsp", tbs: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp",
  piece: "piece", pieces: "piece",
  pinch: "pinch", clove: "clove", cloves: "clove",
  slice: "slice", slices: "slice", bunch: "bunch", can: "can", cans: "can", tin: "can", tins: "can",
};

/**
 * Turns a free-text measure such as "200g", "1 tsp", "1/2 can" or "3" into an amount and a
 * unit. Anything else ("a pinch of", "to serve") gives null: the line becomes "to taste" and
 * the text goes into its note.
 */
export function parseMeasure(measure: string): { amount: number; unit: Unit } | null {
  const match = /^\s*(\d+\/\d+|\d+(?:[.,]\d+)?)\s*([a-z]*)\.?\s*$/i.exec(measure);
  if (!match) return null;
  const [, number, word] = match;
  const amount = number.includes("/")
    ? Number(number.split("/")[0]) / Number(number.split("/")[1])
    : Number(number.replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (word === "") return { amount, unit: "piece" };
  const unit = UNIT_WORDS[word.toLowerCase()];
  return unit ? { amount, unit } : null;
}
