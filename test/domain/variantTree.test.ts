import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../../src/domain/errors/DomainError";
import { Ingredient } from "../../src/domain/ingredients/Ingredient";
import { validateVariantTree } from "../../src/domain/ingredients/variantTree";
import type { Unit } from "../../src/domain/recipes/Unit";

const ingredient = (id: string, parentId: string | null = null, unit: Unit | null = "piece") =>
  Ingredient.create({ id, name: id, unit, parentId });

describe("Ingredient", () => {
  it("can't be its own variant", () => {
    assert.throws(() => ingredient("onion", "onion"), DomainError);
  });

  it("keeps fields it isn't given, and lists tags once", () => {
    const onion = Ingredient.create({ id: "onion", name: "Onion", unit: "piece", allergens: ["celery", "celery"] });
    onion.change({ dietaryClass: "plantBased" });
    assert.equal(onion.unit, "piece");
    assert.deepEqual(onion.details.allergens, ["celery"]);
    assert.equal(onion.details.dietaryClass, "plantBased");
  });
});

describe("validateVariantTree (ADR 0007)", () => {
  const onion = ingredient("onion");
  const red = ingredient("red-onion", "onion");

  it("accepts a variant of an existing parent in the same unit family", () => {
    assert.doesNotThrow(() => validateVariantTree(red, [onion]));
    const flour = ingredient("flour", null, "kg");
    assert.doesNotThrow(() => validateVariantTree(ingredient("rye-flour", "flour", "g"), [flour]));
  });

  it("needs the parent to exist", () => {
    assert.throws(() => validateVariantTree(red, []), DomainError);
  });

  it("rejects units of different families, or a missing unit", () => {
    assert.throws(() => validateVariantTree(ingredient("red-onion", "onion", "g"), [onion]), DomainError);
    assert.throws(() => validateVariantTree(ingredient("red-onion", "onion", null), [onion]), DomainError);
    // Changing the parent's unit is checked against its variants too.
    assert.throws(() => validateVariantTree(ingredient("onion", null, "g"), [onion, red]), DomainError);
  });

  it("rejects a cycle", () => {
    // onion → red-onion, and now onion becomes a variant of red-onion.
    assert.throws(() => validateVariantTree(ingredient("onion", "red-onion"), [onion, red]), DomainError);
  });

  it("allows three levels, not four, counting the variants below too", () => {
    const small = ingredient("small-red-onion", "red-onion");
    assert.doesNotThrow(() => validateVariantTree(small, [onion, red]));
    assert.throws(() => validateVariantTree(ingredient("tiny", "small-red-onion"), [onion, red, small]), DomainError);
    // Moving a two-level subtree under a variant would make four levels.
    const shallot = ingredient("shallot");
    assert.throws(() => validateVariantTree(ingredient("onion", "shallot"), [shallot, red, small]), DomainError);
  });
});
