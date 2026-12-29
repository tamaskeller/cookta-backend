export const UNITS = [
  "g", "dkg", "kg",
  "ml", "dl", "l", "tsp", "tbsp",
  "piece", "pinch", "clove", "slice", "bunch", "can",
] as const;

export type Unit = (typeof UNITS)[number];

/**
 * Units convert only within a family: mass, volume, or a count unit on its own (a piece
 * never becomes a clove). The same rule as the app's MeasurementUnit.Family.
 */
export type UnitFamily = "mass" | "volume" | `count:${Unit}`;

export function unitFamily(unit: Unit): UnitFamily {
  switch (unit) {
    case "g": case "dkg": case "kg":
      return "mass";
    case "ml": case "dl": case "l": case "tsp": case "tbsp":
      return "volume";
    default:
      return `count:${unit}`;
  }
}

/** Whether amounts in one unit can be converted to the other. */
export function areCompatible(a: Unit, b: Unit): boolean {
  return unitFamily(a) === unitFamily(b);
}
