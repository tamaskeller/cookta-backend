import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { IngredientService } from "../../src/application/ingredients/IngredientService";
import { ConflictError } from "../../src/application/shared/errors";
import { DomainError } from "../../src/domain/errors/DomainError";
import { Ingredient } from "../../src/domain/ingredients/Ingredient";
import { FakeIngredients } from "../fakes";

const onionId = "11111111-1111-4111-8111-111111111111";

describe("IngredientService", () => {
  it("creates a variant only if it fits the tree, and returns every field", async () => {
    const ingredients = new FakeIngredients(Ingredient.create({ id: onionId, name: "Onion", unit: "piece" }));
    const service = new IngredientService(ingredients);
    await assert.rejects(service.create({ name: "Red onion", unit: "g", parentId: onionId }), DomainError);
    const dto = await service.create({ name: "Red onion", unit: "piece", parentId: onionId, cuisines: ["hungarian"] });
    assert.deepEqual(
      { unit: dto.unit, parentId: dto.parentId, cuisines: dto.cuisines, dietaryClass: dto.dietaryClass, allergens: dto.allergens },
      { unit: "piece", parentId: onionId, cuisines: ["hungarian"], dietaryClass: null, allergens: [] },
    );
  });

  it("keeps a new user ingredient incomplete: category other, no unit", async () => {
    const dto = await new IngredientService(new FakeIngredients()).create({ name: "Yuzu" });
    assert.equal(dto.category, "other");
    assert.equal(dto.unit, null);
  });

  it("won't change the unit when recipes hold amounts it can't convert (business rule 6)", async () => {
    const ingredients = new FakeIngredients(Ingredient.create({ id: onionId, name: "Garlic", unit: "clove" }));
    const service = new IngredientService(ingredients);
    ingredients.inUse.add(onionId);
    ingredients.unitUses = [{ recipeTitle: "Aglio e olio", unit: "clove" }];

    await assert.rejects(service.update(onionId, { unit: "g" }), /"g" doesn't fit the amounts in "Aglio e olio" \(clove\)/);
    await assert.rejects(service.update(onionId, { unit: null }), ConflictError);
    assert.equal(ingredients.items.get(onionId)?.unit, "clove");
    // Sending the unit it already has is no change.
    assert.equal((await service.update(onionId, { unit: "clove", category: "vegetables" })).category, "vegetables");

    ingredients.unitUses = [];
    assert.equal((await service.update(onionId, { unit: "g" })).unit, "g", "only used to taste");
    ingredients.unitUses = [{ recipeTitle: "Aglio e olio", unit: "g" }];
    assert.equal((await service.update(onionId, { unit: "kg" })).unit, "kg", "converts within the family");
  });

  it("checks the first unit of an ingredient against the recipes that already use it", async () => {
    const ingredients = new FakeIngredients(Ingredient.create({ id: onionId, name: "Butter" }));
    ingredients.unitUses = [{ recipeTitle: "Imported cake", unit: "g" }];
    const service = new IngredientService(ingredients);
    await assert.rejects(service.update(onionId, { unit: "tbsp" }), ConflictError);
    assert.equal((await service.update(onionId, { unit: "dkg" })).unit, "dkg");
  });

  it("won't delete an ingredient that has variants or is used by a recipe", async () => {
    const onion = Ingredient.create({ id: onionId, name: "Onion", unit: "piece" });
    const red = Ingredient.create({ id: "red", name: "Red onion", unit: "piece", parentId: onionId });
    const ingredients = new FakeIngredients(onion, red);
    const service = new IngredientService(ingredients);
    await assert.rejects(service.delete(onionId), ConflictError);
    ingredients.inUse.add("red");
    await assert.rejects(service.delete("red"), ConflictError);
  });
});
