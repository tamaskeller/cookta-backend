import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../../src/domain/errors/DomainError";
import { Ingredient } from "../../src/domain/ingredients/Ingredient";
import { Rating } from "../../src/domain/ratings/Rating";

const now = new Date("2026-12-13T10:00:00Z");

describe("Rating", () => {
  const rate = (stars: number, comment: string | null = null) =>
    Rating.create({ id: "rating", recipeId: "recipe", userId: "user", stars, comment, now });

  it("accepts 1 to 5 whole stars (business rule 1)", () => {
    assert.equal(rate(1).stars, 1);
    assert.equal(rate(5).stars, 5);
    for (const stars of [0, 6, 3.5]) assert.throws(() => rate(stars), DomainError);
  });

  it("replaces the earlier stars and comment when rated again", () => {
    const rating = rate(3, "ok");
    const later = new Date("2026-12-14T10:00:00Z");
    rating.change(5, "  great!  ", later);
    assert.equal(rating.stars, 5);
    assert.equal(rating.comment, "great!");
    assert.equal(rating.updatedAt, later);
  });

  it("stores a blank comment as no comment", () => {
    assert.equal(rate(4, "   ").comment, null);
  });
});

describe("Ingredient", () => {
  it("trims its name and needs one", () => {
    assert.equal(Ingredient.create({ id: "i", name: "  Onion ", category: "vegetables" }).name, "Onion");
    assert.throws(() => Ingredient.create({ id: "i", name: "  ", category: "other" }), DomainError);
  });

  it("can be renamed and recategorised", () => {
    const ingredient = Ingredient.create({ id: "i", name: "Shitake", category: "other" });
    ingredient.change({ name: "Shiitake", category: "vegetables" });
    assert.equal(ingredient.name, "Shiitake");
    assert.equal(ingredient.category, "vegetables");
  });
});
