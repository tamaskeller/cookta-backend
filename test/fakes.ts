// In-memory stand-ins for the interfaces the services depend on, so the business logic can be
// tested without PostgreSQL, Redis, SMTP or TheMealDB.

import type { RecipeCache } from "../src/application/recipes/RecipeCache";
import type { Page, RecipeDetails, RecipeReadRepository, RecipeSummary } from "../src/application/recipes/RecipeReadRepository";
import type { ImportedMeal, RecipeImportSource } from "../src/application/shared/RecipeImportSource";
import type { EmailSender } from "../src/application/shared/EmailSender";
import type { PasswordHasher } from "../src/application/auth/PasswordHasher";
import type { TokenService } from "../src/application/auth/TokenService";
import type { AuthUser } from "../src/application/auth/AuthUser";
import type { Ingredient } from "../src/domain/ingredients/Ingredient";
import type { IngredientRepository, UnitUse } from "../src/domain/ingredients/IngredientRepository";
import type { Recipe } from "../src/domain/recipes/Recipe";
import type { RecipeRepository } from "../src/domain/recipes/RecipeRepository";
import type { User } from "../src/domain/users/User";
import type { UserRepository } from "../src/domain/users/UserRepository";

export class FakeRecipes implements RecipeRepository {
  readonly items = new Map<string, Recipe>();
  async findById(id: string) { return this.items.get(id) ?? null; }
  async exists(id: string) { return this.items.has(id); }
  async save(recipe: Recipe) { this.items.set(recipe.id, recipe); }
  async delete(id: string) { this.items.delete(id); }
}

export class FakeIngredients implements IngredientRepository {
  readonly items = new Map<string, Ingredient>();
  constructor(...ingredients: Ingredient[]) { ingredients.forEach((i) => this.items.set(i.id, i)); }
  async findById(id: string) { return this.items.get(id) ?? null; }
  async findByIds(ids: string[]) { return ids.flatMap((id) => this.items.get(id) ?? []); }
  async findByName(name: string) {
    return [...this.items.values()].find((i) => i.name.toLowerCase() === name.toLowerCase()) ?? null;
  }
  async isNameTaken(name: string, exceptId?: string) {
    return [...this.items.values()].some((i) =>
      i.id !== exceptId &&
      [i.name, i.details.translations.hu?.name].some((taken) => taken?.toLowerCase() === name.toLowerCase()));
  }
  async list() { return [...this.items.values()]; }
  inUse = new Set<string>();
  async isInUse(id: string) { return this.inUse.has(id); }
  unitUses: UnitUse[] = [];
  async findUnitUses() { return this.unitUses; }
  async hasVariants(id: string) { return [...this.items.values()].some((i) => i.parentId === id); }
  async save(ingredient: Ingredient) { this.items.set(ingredient.id, ingredient); }
  async delete(id: string) { this.items.delete(id); }
}

export class FakeUsers implements UserRepository {
  readonly items = new Map<string, User>();
  async findById(id: string) { return this.items.get(id) ?? null; }
  async findByEmail(email: string) { return [...this.items.values()].find((u) => u.email === email) ?? null; }
  async findByIds(ids: string[]) { return ids.flatMap((id) => this.items.get(id) ?? []); }
  async save(user: User) { this.items.set(user.id, user); }
}

/** Answers from the fake recipe store, shaped like the real read repository's read models. */
export class FakeReads implements RecipeReadRepository {
  searches = 0;
  constructor(private readonly recipes: FakeRecipes) {}

  async search(): Promise<Page<RecipeSummary>> {
    this.searches++;
    const items = [...this.recipes.items.values()].map((recipe) => this.summary(recipe));
    return { items, totalItems: items.length };
  }

  async findDetails(id: string): Promise<RecipeDetails | null> {
    const recipe = this.recipes.items.get(id);
    if (!recipe) return null;
    return {
      ...this.summary(recipe),
      instructions: recipe.content.instructions,
      term: recipe.content.term,
      cuisines: recipe.content.cuisines,
      steps: recipe.content.steps,
      createdAt: recipe.createdAt,
      updatedAt: recipe.updatedAt,
      lines: recipe.content.lines.map((line) => ({
        ingredient: {
          id: line.ingredientId,
          name: line.ingredientId,
          category: "other" as const,
          unit: null,
          parentId: null,
          cuisines: [],
          dietaryClass: null,
          allergens: [],
          translations: {},
        },
        amount: line.amount,
        unit: line.unit,
        note: line.note,
        isOptional: line.isOptional,
        group: line.group,
        translations: line.translations ?? {},
      })),
    };
  }

  async findCatalog(): Promise<RecipeDetails[]> {
    const published = [...this.recipes.items.values()].filter((recipe) => recipe.isPublished);
    const details = await Promise.all(published.map((recipe) => this.findDetails(recipe.id)));
    return details.filter((recipe) => recipe !== null);
  }

  private summary(recipe: Recipe): RecipeSummary {
    const { content } = recipe;
    return {
      id: recipe.id,
      title: content.title,
      description: content.description,
      servings: content.servings,
      totalTimeMinutes: content.totalTimeMinutes,
      difficulty: content.difficulty,
      imageUrl: content.imageUrl,
      isPublished: recipe.isPublished,
      author: { id: recipe.authorId, displayName: "Author" },
      averageRating: null,
      ratingCount: 0,
      translations: content.translations ?? {},
    };
  }
}

export class FakeCache implements RecipeCache {
  readonly values = new Map<string, unknown>();
  invalidations = 0;
  async get<T>(key: string) { return (this.values.get(key) as T) ?? null; }
  async set<T>(key: string, value: T) { this.values.set(key, value); }
  async invalidateLists() { this.invalidations++; this.values.clear(); }
}

export class FakeImportSource implements RecipeImportSource {
  constructor(private readonly meal: ImportedMeal | null) {}
  async findMeal() { return this.meal; }
}

export class FakeEmail implements EmailSender {
  readonly sent: string[] = [];
  constructor(private readonly fail = false) {}
  async sendWelcome(to: { email: string }) {
    if (this.fail) throw new Error("SMTP down");
    this.sent.push(to.email);
  }
}

/** "Hashes" by prefixing, so tests can see which password was stored. */
export const fakeHasher: PasswordHasher = {
  hash: async (password) => `hashed:${password}`,
  verify: async (password, hash) => hash === `hashed:${password}`,
};

export const fakeTokens: TokenService = {
  issue: (user: AuthUser) => `token-for-${user.id}`,
  verify: () => null,
};
