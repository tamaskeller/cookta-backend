export const INGREDIENT_CATEGORIES = [
  "vegetables", "fruit", "dairyAndEggs", "meat", "fishAndSeafood", "grainsAndLegumes", "baking",
  "herbsAndSpices", "oilsAndFats", "condimentsAndSauces", "cannedAndJarred", "nutsAndSeeds",
  "beverages", "brewing", "other",
] as const;

export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];
