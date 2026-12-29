import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../../src/domain/errors/DomainError";
import { Recipe, type RecipeContent } from "../../src/domain/recipes/Recipe";
import type { RecipeIngredient } from "../../src/domain/recipes/RecipeIngredient";
import type { RecipeStep } from "../../src/domain/recipes/RecipeStep";

const now = new Date("2026-12-13T10:00:00Z");

function line(ingredientId: string, changes: Partial<RecipeIngredient> = {}): RecipeIngredient {
  return { ingredientId, amount: 1, unit: "piece", note: null, isOptional: false, group: null, ...changes };
}

function content(changes: Partial<RecipeContent> = {}): RecipeContent {
  return {
    title: "Soup",
    instructions: "Cook it.",
    description: null,
    servings: 4,
    totalTimeMinutes: 30,
    difficulty: "easy",
    term: "short",
    cuisines: [],
    imageUrl: null,
    lines: [line("onion")],
    steps: [],
    ...changes,
  };
}

function step(changes: Partial<RecipeStep> = {}): RecipeStep {
  return { id: "s1", description: "Chop the onion.", tips: null, activeSeconds: 60, waitingSeconds: null, ingredients: [], ...changes };
}

const create = (changes: Partial<RecipeContent> = {}) =>
  Recipe.create({ id: "r1", authorId: "author", content: content(changes), now });

describe("Recipe (aggregate root)", () => {
  it("creates a valid recipe and tidies its text", () => {
    const recipe = create({ title: "  Soup  ", lines: [line("onion", { group: "  ", note: " chopped " })] });
    assert.equal(recipe.content.title, "Soup");
    assert.equal(recipe.content.lines[0].group, null);
    assert.equal(recipe.content.lines[0].note, "chopped");
  });

  it("needs at least one ingredient line", () => {
    assert.throws(() => create({ lines: [] }), DomainError);
  });

  it("needs instructions or at least one step", () => {
    assert.throws(() => create({ instructions: null, steps: [] }), DomainError);
    assert.equal(create({ instructions: "  ", steps: [step()] }).content.instructions, null);
  });

  it("tidies steps and checks their description and times", () => {
    const recipe = create({ steps: [step({ description: " Chop. ", tips: "  " })] });
    assert.equal(recipe.content.steps[0].description, "Chop.");
    assert.equal(recipe.content.steps[0].tips, null);
    assert.throws(() => create({ steps: [step({ description: " " })] }), DomainError);
    for (const seconds of [0, -5, 1.5]) {
      assert.throws(() => create({ steps: [step({ activeSeconds: seconds })] }), DomainError);
      assert.throws(() => create({ steps: [step({ waitingSeconds: seconds })] }), DomainError);
    }
  });

  it("lets a step use only the recipe's own ingredients, with valid amounts", () => {
    assert.doesNotThrow(() => create({ steps: [step({ ingredients: [{ ingredientId: "onion", amount: 1, unit: "piece" }] })] }));
    assert.throws(() => create({ steps: [step({ ingredients: [{ ingredientId: "garlic", amount: null, unit: null }] })] }), DomainError);
    assert.throws(() => create({ steps: [step({ ingredients: [{ ingredientId: "onion", amount: 1, unit: null }] })] }), DomainError);
  });

  it("lists each cuisine once", () => {
    assert.deepEqual(create({ cuisines: ["hungarian", "hungarian", "italian"] }).content.cuisines, ["hungarian", "italian"]);
  });

  it("needs a title and instructions", () => {
    assert.throws(() => create({ title: " " }), DomainError);
    assert.throws(() => create({ instructions: "" }), DomainError);
  });

  it("allows an ingredient only once per group", () => {
    assert.throws(() => create({ lines: [line("mushroom"), line("mushroom")] }), /once per group/);
    assert.throws(
      () => create({ lines: [line("mushroom", { group: "Soup" }), line("mushroom", { group: "Soup" })] }),
      /once per group/,
    );
  });

  it("allows the same ingredient in different groups", () => {
    const recipe = create({ lines: [line("mushroom", { group: "Soup" }), line("mushroom", { group: "Topping" })] });
    assert.equal(recipe.content.lines.length, 2);
  });

  it("allows 'to taste' lines without an amount or unit", () => {
    const recipe = create({ lines: [line("salt", { amount: null, unit: null })] });
    assert.equal(recipe.content.lines[0].amount, null);
  });

  it("rejects an amount without a unit, a unit without an amount, and non-positive amounts", () => {
    assert.throws(() => create({ lines: [line("onion", { unit: null })] }), /needs a unit/);
    assert.throws(() => create({ lines: [line("onion", { amount: null })] }), /needs an amount/);
    assert.throws(() => create({ lines: [line("onion", { amount: 0 })] }), /positive number/);
  });

  it("rejects servings or a time that isn't a positive whole number", () => {
    assert.throws(() => create({ servings: 0 }), DomainError);
    assert.throws(() => create({ totalTimeMinutes: 2.5 }), DomainError);
  });

  it("changes only the fields given, and keeps the lines unless new ones are given", () => {
    const recipe = create({ lines: [line("onion"), line("garlic")] });
    const later = new Date("2026-12-14T10:00:00Z");

    recipe.update({ title: "Better soup" }, later, { role: "user" });
    assert.equal(recipe.content.title, "Better soup");
    assert.equal(recipe.content.lines.length, 2);
    assert.equal(recipe.updatedAt, later);

    recipe.update({ lines: [line("leek")] }, later, { role: "user" });
    assert.deepEqual(recipe.content.lines.map((l) => l.ingredientId), ["leek"]);
  });

  it("checks the rules again when updated", () => {
    const recipe = create();
    assert.throws(() => recipe.update({ lines: [] }, now, { role: "admin" }), DomainError);
  });

  it("can be changed by its author or an admin, but nobody else (business rule 2)", () => {
    const recipe = create();
    assert.equal(recipe.canBeChangedBy({ id: "author", role: "user" }), true);
    assert.equal(recipe.canBeChangedBy({ id: "someone-else", role: "user" }), false);
    assert.equal(recipe.canBeChangedBy({ id: "someone-else", role: "admin" }), true);
  });

  it("starts unpublished, and only an admin can publish it (business rule 4)", () => {
    const recipe = create();
    assert.equal(recipe.isPublished, false);
    assert.equal(recipe.canBePublishedBy({ role: "user" }), false);
    assert.equal(recipe.canBePublishedBy({ role: "admin" }), true);

    recipe.setPublished(true);
    assert.equal(recipe.isPublished, true);
  });

  it("leaves the catalog when anyone but an admin changes it (business rule 5)", () => {
    const recipe = create();
    recipe.setPublished(true);

    recipe.update({ title: "Checked by an admin" }, now, { role: "admin" });
    assert.equal(recipe.isPublished, true);

    recipe.update({ title: "Changed by its author" }, now, { role: "user" });
    assert.equal(recipe.isPublished, false);
  });
});
