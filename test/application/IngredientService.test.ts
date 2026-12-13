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
