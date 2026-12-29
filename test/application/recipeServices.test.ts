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
const admin = { id: "admin", role: "admin" as const };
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
    const recipe = Recipe.create({
      id: "22222222-2222-4222-8222-222222222222",
      authorId: author.id,
      now: new Date(),
      content: {
        ...soupContent,
        translations: { hu: { title: "Hagymaleves" } },
        steps: [{ ...simmer, translations: { hu: { description: "Főzd puhára." } } }],
      },
    });
    recipe.setPublished(true);
    await recipes.save(recipe);
    const english = await queries.list({ page: 1, pageSize: 20 }, "en");
    const hungarian = await queries.list({ page: 1, pageSize: 20 }, "hu");
    assert.equal(english.items[0].title, "Onion soup");
    assert.equal(hungarian.items[0].title, "Hagymaleves");
    assert.equal(reads.searches, 2);
    assert.ok(cache.values.has("recipes:list:hu::1:20"));

    const [catalogRecipe] = await queries.catalog("hu");
    assert.equal(catalogRecipe.steps[0].description, "Főzd puhára.");
    assert.equal(catalogRecipe.ingredients[0].note, null);
  });

  it("returns the published recipes in full as the catalog, without caching it", async () => {
    const commands = new RecipeCommandService(recipes, new FakeIngredients(onion), reads, cache, new FakeImportSource(null));
    const first = await commands.create(soup, author);
    const second = await commands.create({ ...soup, title: "Second soup", steps: [{ description: "Simmer.", waitingSeconds: 600 }] }, author);
    await commands.create({ ...soup, title: "Unchecked soup" }, author);
    await commands.setPublished(first.id, true, admin);
    await commands.setPublished(second.id, true, admin);
    cache.values.clear();

    const catalog = await queries.catalog();
    assert.deepEqual(catalog.map((recipe) => recipe.title).sort(), ["Onion soup", "Second soup"]);
    assert.equal(catalog.find((recipe) => recipe.title === "Second soup")?.steps[0].waitingSeconds, 600);
    assert.ok(catalog.every((recipe) => recipe.isPublished));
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

  it("lets only admins publish a recipe or take it out, and clears the cached lists", async () => {
    const service = commands();
    const { id, isPublished } = await service.create(soup, author);
    assert.equal(isPublished, false, "new recipes start outside the catalog");
    await assert.rejects(service.setPublished(id, true, author), ForbiddenError);
    await assert.rejects(service.setPublished("missing", true, admin), NotFoundError);

    const invalidations = cache.invalidations;
    assert.equal((await service.setPublished(id, true, admin)).isPublished, true);
    assert.equal(cache.invalidations, invalidations + 1);
    assert.equal((await service.setPublished(id, false, admin)).isPublished, false);
  });

  it("keeps a published recipe in the catalog when its author or an admin changes it", async () => {
    const service = commands();
    const { id } = await service.create(soup, author);
    await service.setPublished(id, true, admin);

    assert.equal((await service.update(id, { title: "Admin edit" }, admin)).isPublished, true);
    assert.equal((await service.update(id, { title: "Author edit" }, author)).isPublished, true);
  });

  describe("on a translated recipe", () => {
    const line = { ingredientId: onion.id, amount: 3, unit: "piece" as const };
    const translated: CreateRecipeRequest = {
      title: "Onion soup",
      description: "A classic.",
      translations: { hu: { title: "Hagymaleves", description: "Klasszikus." } },
      ingredients: [{ ...line, note: "sliced", translations: { hu: { note: "szeletelve" } } }],
      steps: [{ description: "Simmer.", translations: { hu: { description: "Főzd lassú tűzön." } } }],
    };

    it("edits both languages side by side", async () => {
      const service = commands();
      const { id, ...created } = await service.create(translated, author);
      assert.deepEqual(created.steps[0].translations, { hu: { description: "Főzd lassú tűzön." } });

      const changes = { title: "French onion soup", translations: { hu: { title: "Francia hagymaleves" } } };
      assert.equal((await service.update(id, changes, author)).title, "French onion soup");
      const hungarian = await service.update(id, { servings: 4 }, author, "hu");
      assert.equal(hungarian.title, "Francia hagymaleves");
      assert.equal(hungarian.description, "Klasszikus.");
    });

    it("shows a Hungarian author's edit, and keeps the English text", async () => {
      const service = commands();
      const { id } = await service.create(translated, author);
      assert.equal((await service.update(id, { title: "Francia hagymaleves" }, author, "hu")).title, "Francia hagymaleves");
      assert.equal(recipes.items.get(id)?.content.title, "Onion soup");
    });

    it("keeps every translation when an English response is sent back", async () => {
      const service = commands();
      const { id, steps, ingredients: lines, translations } = await service.create(translated, author);
      const ingredientInputs = lines.map(({ ingredient, ...rest }) => ({ ...rest, ingredientId: ingredient.id }));
      const dto = await service.update(id, { steps, ingredients: ingredientInputs, translations }, author);
      assert.deepEqual(dto.ingredients[0].translations, { hu: { note: "szeletelve" } });
      assert.deepEqual(dto.steps[0].translations, { hu: { description: "Főzd lassú tűzön." } });
      assert.deepEqual(dto.translations, translated.translations);
    });

    it("refuses translated lines or steps from a client that read them in Hungarian", async () => {
      const service = commands();
      const { id } = await service.create(translated, author);
      const steps = [{ description: "Főzd puhára." }];
      await assert.rejects(service.update(id, { steps }, author, "hu"), /steps are translated/);
      await assert.rejects(service.update(id, { ingredients: [line] }, author, "hu"), /ingredients are translated/);
      // A recipe typed in Hungarian has no translations, so there is nothing to mix up.
      const typed = await service.create({ title: "Nagyi levese", ingredients: [line], steps }, author, "hu");
      assert.equal((await service.update(typed.id, { steps }, author, "hu")).steps[0].description, "Főzd puhára.");
    });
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

  it("imports an amount that doesn't fit the ingredient's unit family as a note", async () => {
    ingredients.items.set(onion.id, Ingredient.create({ id: onion.id, name: "Onion", unit: "piece" }));
    const meal = { title: "Onion tart", instructions: "Bake it.", imageUrl: null, category: null, area: null };
    const dto = await commands({ ...meal, ingredients: [{ name: "Onion", measure: "200g" }] }).importFromMealDb("1", author);
    const [line] = dto.ingredients;
    assert.deepEqual([line.amount, line.unit, line.note], [null, null, "200g"]);
  });

  it("answers NotFound when TheMealDB has no such meal", async () => {
    await assert.rejects(commands(null).importFromMealDb("1", author), NotFoundError);
  });
});
