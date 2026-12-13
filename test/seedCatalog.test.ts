import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { catalogId, catalogIngredients, catalogRecipes, readCatalogFiles, uuidV5 } from "../src/seedCatalog";

describe("The seed's catalog", () => {
  it("makes RFC 9562 version 5 UUIDs", () => {
    // The RFC's example: "www.example.com" in the DNS namespace.
    assert.equal(uuidV5("www.example.com", "6ba7b810-9dad-11d1-80b4-00c04fd430c8"), "2ed6657d-e927-568b-95e1-2665a8aea6a2");
  });

  it("derives the same ID from the same slug, and different IDs for different kinds", () => {
    assert.equal(catalogId("ingredient", "onion"), catalogId("ingredient", "onion"));
    assert.notEqual(catalogId("ingredient", "onion"), catalogId("recipe", "onion"));
  });

  it("loads every ingredient and recipe, valid, with parents before their variants", () => {
    const files = readCatalogFiles();
    const ingredients = catalogIngredients(files.ingredients);
    assert.equal(ingredients.length, files.ingredients.length);
    const seen = new Set<string>();
    for (const ingredient of ingredients) {
      if (ingredient.parentId !== null) assert.ok(seen.has(ingredient.parentId), `${ingredient.name} comes before its parent`);
      seen.add(ingredient.id);
    }

    const recipes = catalogRecipes(files.recipes, ingredients, "admin");
    assert.equal(recipes.length, files.recipes.length);
    const gulyas = recipes.find((recipe) => recipe.id === catalogId("recipe", "gulyas"))!;
    const onion = gulyas.content.lines.find((line) => line.ingredientId === catalogId("ingredient", "onion"))!;
    // "amount": 2 without a unit in the file: the ingredient's default unit.
    assert.deepEqual([onion.amount, onion.unit], [2, "piece"]);
    assert.ok(gulyas.content.steps.length > 0);
  });
});
