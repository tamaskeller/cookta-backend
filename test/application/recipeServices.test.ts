import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { CreateRecipeRequest } from "../../src/application/recipes/dto";
import { RecipeCommandService } from "../../src/application/recipes/RecipeCommandService";
import { RecipeQueryService } from "../../src/application/recipes/RecipeQueryService";
import { ForbiddenError, NotFoundError } from "../../src/application/shared/errors";
import { DomainError } from "../../src/domain/errors/DomainError";
import { Ingredient } from "../../src/domain/ingredients/Ingredient";
import { Recipe } from "../../src/domain/recipes/Recipe";
import { FakeCache, FakeImportSource, FakeIngredients, FakeReads, FakeRecipes } from "../fakes";

const author = { id: "author", role: "user" as const };
const stranger = { id: "stranger", role: "user" as const };
const onion = Ingredient.create({ id: "11111111-1111-4111-8111-111111111111", name: "Onion", category: "vegetables" });

const soup: CreateRecipeRequest = {
  title: "Onion soup",
  instructions: "Cook the onions.",
  ingredients: [{ ingredientId: onion.id, amount: 3, unit: "piece" }],
};

const simmer = { id: "step-1", description: "Simmer until soft.", tips: null, activeSeconds: null, waitingSeconds: 600, ingredients: [] };
const soupContent = {
  title: "Onion soup",
  instructions: null,
  description: null,
  servings: null,
  totalTimeMinutes: null,
  difficulty: null,
  term: null,
  cuisines: [],
  imageUrl: null,
  lines: [{ ingredientId: onion.id, amount: 3, unit: "piece" as const, note: null, isOptional: false, group: null }],
  steps: [simmer],
};

describe("RecipeQueryService (cache-aside)", () => {
  let recipes: FakeRecipes, reads: FakeReads, cache: FakeCache, queries: RecipeQueryService;

  beforeEach(() => {
    recipes = new FakeRecipes();
    reads = new FakeReads(recipes);
    cache = new FakeCache();
    queries = new RecipeQueryService(reads, cache);
  });

  it("reads the database on a miss and stores the result", async () => {
    const page = await queries.list({ page: 1, pageSize: 20 });
    assert.equal(reads.searches, 1);
    assert.deepEqual(cache.values.get("recipes:list:en::1:20"), page);
  });

  it("answers from the cache on a hit, without reading the database", async () => {
    await queries.list({ search: "soup", page: 1, pageSize: 20 });
    await queries.list({ search: "soup", page: 1, pageSize: 20 });
    assert.equal(reads.searches, 1);
  });

  it("keeps different searches and pages apart", async () => {
    await queries.list({ search: "soup", page: 1, pageSize: 20 });
    await queries.list({ search: "soup", page: 2, pageSize: 20 });
    await queries.list({ search: "stew", page: 1, pageSize: 20 });
    assert.equal(reads.searches, 3);
  });

  it("answers in the asked language, with one cache entry per language", async () => {
    await recipes.save(
      Recipe.create({
        id: "22222222-2222-4222-8222-222222222222",
        authorId: author.id,
        now: new Date(),
        content: {
          ...soupContent,
          translations: { hu: { title: "Hagymaleves" } },
          steps: [{ ...simmer, translations: { hu: { description: "Főzd puhára." } } }],
        },
      }),
    );
    const english = await queries.list({ page: 1, pageSize: 20 }, "en");
    const hungarian = await queries.list({ page: 1, pageSize: 20 }, "hu");
    assert.equal(english.items[0].title, "Onion soup");
    assert.equal(hungarian.items[0].title, "Hagymaleves");
    assert.equal(reads.searches, 2);
    assert.ok(cache.values.has("recipes:list:hu::1:20"));

    const [recipe] = await queries.catalog("hu");
    assert.equal(recipe.steps[0].description, "Főzd puhára.");
    assert.equal(recipe.ingredients[0].note, null);
  });

  it("returns the whole catalog in full, without caching it", async () => {
    const commands = new RecipeCommandService(recipes, new FakeIngredients(onion), reads, cache, new FakeImportSource(null));
    await commands.create(soup, author);
    await commands.create({ ...soup, title: "Second soup", steps: [{ description: "Simmer.", waitingSeconds: 600 }] }, author);
    const catalog = await queries.catalog();
    assert.deepEqual(catalog.map((recipe) => recipe.title).sort(), ["Onion soup", "Second soup"]);
    assert.equal(catalog.find((recipe) => recipe.title === "Second soup")?.steps[0].waitingSeconds, 600);
    assert.equal(cache.values.size, 0);
  });

  it("answers NotFound for an unknown recipe", async () => {
    await assert.rejects(queries.get("missing"), NotFoundError);
  });
});

describe("RecipeCommandService", () => {
  let recipes: FakeRecipes, ingredients: FakeIngredients, cache: FakeCache;
  const commands = (meal: ConstructorParameters<typeof FakeImportSource>[0] = null) =>
    new RecipeCommandService(recipes, ingredients, new FakeReads(recipes), cache, new FakeImportSource(meal));

  beforeEach(() => {
    recipes = new FakeRecipes();
    ingredients = new FakeIngredients(onion);
    cache = new FakeCache();
  });

  it("creates a recipe owned by the caller, clears the cached lists, and returns the DTO", async () => {
    const dto = await commands().create(soup, author);
    assert.equal(dto.title, "Onion soup");
    assert.equal(dto.author.id, "author");
    assert.equal(recipes.items.size, 1);
    assert.equal(cache.invalidations, 1);
  });

  it("rejects a unit from another family than the ingredient's", async () => {
    ingredients.items.set(onion.id, Ingredient.create({ id: onion.id, name: "Onion", unit: "piece" }));
    await assert.rejects(commands().create({ ...soup, ingredients: [{ ingredientId: onion.id, amount: 200, unit: "g" }] }, author), DomainError);
    const withStep = {
      ...soup,
      steps: [{ description: "Chop.", ingredients: [{ ingredientId: onion.id, amount: 1, unit: "clove" as const }] }],
    };
    await assert.rejects(commands().create(withStep, author), DomainError);
    const dto = await commands().create({ ...soup, steps: [{ description: "Chop.", activeSeconds: 60 }] }, author);
    assert.equal(dto.steps.length, 1);
  });

  it("rejects a line with an unknown ingredient", async () => {
    const request = { ...soup, ingredients: [{ ingredientId: "00000000-0000-4000-8000-000000000000" }] };
    await assert.rejects(commands().create(request, author), DomainError);
  });

  it("lets only the author or an admin change or delete a recipe", async () => {
    const service = commands();
    const { id } = await service.create(soup, author);
    await assert.rejects(service.update(id, { title: "Mine now" }, stranger), ForbiddenError);
    await assert.rejects(service.delete(id, stranger), ForbiddenError);

    const updated = await service.update(id, { title: "Admin edit" }, { id: "admin", role: "admin" });
    assert.equal(updated.title, "Admin edit");
  });

  it("deletes a recipe and clears the cached lists", async () => {
    const service = commands();
    const { id } = await service.create(soup, author);
    await service.delete(id, author);
    assert.equal(recipes.items.size, 0);
    assert.equal(cache.invalidations, 2);
  });

  it("imports a meal: matches known ingredients, creates missing ones, parses measures", async () => {
    const dto = await commands({
      title: "Onion tart",
      instructions: "Bake it.",
      imageUrl: null,
      category: "Vegetarian",
      area: "French",
      ingredients: [
        { name: "onion", measure: "2" },
        { name: "Puff pastry", measure: "1 sheet" },
        { name: "onion", measure: "1" },
      ],
    }).importFromMealDb("52772", author);

    assert.equal(dto.ingredients.length, 2, "an ingredient listed twice is imported once");
    assert.deepEqual([dto.ingredients[0].amount, dto.ingredients[0].unit], [2, "piece"]);
    assert.equal(dto.ingredients[1].amount, null);
    assert.equal(dto.ingredients[1].note, "1 sheet");
    const pastry = await ingredients.findByName("puff pastry");
    assert.equal(pastry?.category, "other");
    assert.equal(dto.description, "Vegetarian, French");
  });

  it("answers NotFound when TheMealDB has no such meal", async () => {
    await assert.rejects(commands(null).importFromMealDb("1", author), NotFoundError);
  });
});
