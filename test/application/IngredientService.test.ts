import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { IngredientService } from "../../src/application/ingredients/IngredientService";
import { ConflictError, ForbiddenError } from "../../src/application/shared/errors";
import { DomainError } from "../../src/domain/errors/DomainError";
import { Ingredient } from "../../src/domain/ingredients/Ingredient";
import { FakeIngredients } from "../fakes";

const onionId = "11111111-1111-4111-8111-111111111111";
const admin = { id: "admin", role: "admin" as const };
const user = { id: "user", role: "user" as const };

describe("IngredientService", () => {
  it("creates a variant only if it fits the tree, and returns every field", async () => {
    const ingredients = new FakeIngredients(Ingredient.create({ id: onionId, name: "Onion", unit: "piece" }));
    const service = new IngredientService(ingredients);
    await assert.rejects(service.create({ name: "Red onion", unit: "g", parentId: onionId }, admin), DomainError);
    const dto = await service.create({ name: "Red onion", unit: "piece", parentId: onionId, cuisines: ["hungarian"] }, admin);
    assert.deepEqual(
      { unit: dto.unit, parentId: dto.parentId, cuisines: dto.cuisines, dietaryClass: dto.dietaryClass, allergens: dto.allergens },
      { unit: "piece", parentId: onionId, cuisines: ["hungarian"], dietaryClass: null, allergens: [] },
    );
  });

  it("keeps a new user ingredient incomplete: category other, no unit", async () => {
    const dto = await new IngredientService(new FakeIngredients()).create({ name: "Yuzu" }, user);
    assert.equal(dto.category, "other");
    assert.equal(dto.unit, null);
  });

  it("lets only admins set more than the name and category (business rule 7)", async () => {
    const ingredients = new FakeIngredients();
    const service = new IngredientService(ingredients);
    const finished = { name: "Nut butter", unit: "g" as const, dietaryClass: "plantBased" as const, allergens: [] };
    await assert.rejects(service.create(finished, user), ForbiddenError);
    await assert.rejects(service.create({ name: "Nut butter", allergens: [] }, user), ForbiddenError);
    assert.equal(ingredients.items.size, 0);
    assert.equal((await service.create({ name: "Peanuts", category: "nutsAndSeeds" }, user)).category, "nutsAndSeeds");
    assert.equal((await service.create(finished, admin)).unit, "g");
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

  it("renames in the language the admin reads, or in both at once", async () => {
    const onion = Ingredient.create({ id: onionId, name: "Onion", translations: { hu: { name: "Hagyma" } } });
    const service = new IngredientService(new FakeIngredients(onion));

    const hungarian = await service.update(onionId, { name: "Vöröshagyma", category: "vegetables" }, "hu");
    assert.equal(hungarian.name, "Vöröshagyma");
    assert.equal(onion.name, "Onion", "the English name stays");

    const both = await service.update(onionId, { name: "Yellow onion", translations: { hu: { name: "Sárga hagyma" } } });
    assert.equal(both.name, "Yellow onion");
    assert.deepEqual(both.translations, { hu: { name: "Sárga hagyma" } });
    assert.equal((await service.list(undefined, "hu"))[0].name, "Sárga hagyma");
  });

  it("keeps names unique in every language", async () => {
    const onion = Ingredient.create({ id: onionId, name: "Onion", translations: { hu: { name: "Vöröshagyma" } } });
    const leek = Ingredient.create({ id: "leek", name: "Leek", translations: { hu: { name: "Póréhagyma" } } });
    const service = new IngredientService(new FakeIngredients(onion, leek));
    await assert.rejects(service.create({ name: "vöröshagyma" }, user, "hu"), ConflictError);
    await assert.rejects(service.create({ name: "ONION" }, user), ConflictError);
    await assert.rejects(service.create({ name: "Bulb", translations: { hu: { name: "Vöröshagyma" } } }, admin), ConflictError);
    await assert.rejects(service.update("leek", { translations: { hu: { name: "Vöröshagyma" } } }), ConflictError);
    // An ingredient never clashes with itself: a new letter case or the same name again is fine.
    assert.equal((await service.update(onionId, { name: "onion", translations: { hu: { name: "Vöröshagyma" } } })).name, "onion");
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
