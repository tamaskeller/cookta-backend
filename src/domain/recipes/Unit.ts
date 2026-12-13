export const UNITS = [
  "g", "dkg", "kg",
  "ml", "dl", "l", "tsp", "tbsp",
  "piece", "pinch", "clove", "slice", "bunch", "can",
] as const;

export type Unit = (typeof UNITS)[number];
