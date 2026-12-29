import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { updateIngredientSchema } from "../../src/api/ingredients/ingredientSchemas";
import { updateRecipeSchema } from "../../src/api/recipes/recipeSchemas";

const options = { stripUnknown: true, convert: true };

describe("Translations in requests", () => {
  it("takes the Hungarian texts, trimmed, and drops languages and fields it doesn't know", () => {
    const { value, error } = updateIngredientSchema.validate(
      { translations: { hu: { name: " Túró ", colour: "white" }, de: { name: "Quark" } } },
      options,
    );
    assert.equal(error, undefined);
    assert.deepEqual(value, { translations: { hu: { name: "Túró" } } });
  });

  it("allows an empty translation, which removes it, but no empty title or name", () => {
    assert.equal(updateRecipeSchema.validate({ translations: { hu: { title: null, description: "" } } }, options).error, undefined);
    assert.ok(updateRecipeSchema.validate({ title: "" }, options).error);
    assert.ok(updateIngredientSchema.validate({ name: "" }, options).error);
  });

  it("limits a translation's length like the text it translates", () => {
    assert.ok(updateIngredientSchema.validate({ translations: { hu: { name: "x".repeat(101) } } }, options).error);
    assert.ok(updateRecipeSchema.validate({ translations: { hu: { title: "x".repeat(201) } } }, options).error);
  });

  it("takes translations on ingredient lines and steps", () => {
    const line = { ingredientId: "11111111-1111-4111-8111-111111111111", translations: { hu: { note: "apróra vágva", group: "Tészta" } } };
    const step = { description: "Chop.", translations: { hu: { description: "Aprítsd fel.", tips: null } } };
    const { value, error } = updateRecipeSchema.validate({ ingredients: [line], steps: [step] }, options);
    assert.equal(error, undefined);
    assert.deepEqual(value.ingredients[0].translations, line.translations);
    assert.deepEqual(value.steps[0].translations, step.translations);
  });
});

describe("A recipe's term", () => {
  it("is short, rapid or long", () => {
    for (const term of ["short", "rapid", "long"]) assert.equal(updateRecipeSchema.validate({ term }, options).error, undefined);
    assert.ok(updateRecipeSchema.validate({ term: "slow" }, options).error);
  });
});
