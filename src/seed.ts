import { randomUUID } from "node:crypto";
import { Ingredient } from "./domain/ingredients/Ingredient";
import type { IngredientCategory } from "./domain/ingredients/IngredientCategory";
import { Rating } from "./domain/ratings/Rating";
import { Recipe } from "./domain/recipes/Recipe";
import { User } from "./domain/users/User";
import { env } from "./infrastructure/config/env";
import { createLogger } from "./infrastructure/logging/logger";
import { createDataSource } from "./infrastructure/persistence/dataSource";
import { TypeOrmIngredientRepository } from "./infrastructure/persistence/ingredients/TypeOrmIngredientRepository";
import { TypeOrmRatingRepository } from "./infrastructure/persistence/ratings/TypeOrmRatingRepository";
import { TypeOrmRecipeRepository } from "./infrastructure/persistence/recipes/TypeOrmRecipeRepository";
import { UserEntity } from "./infrastructure/persistence/users/UserEntity";
import { TypeOrmUserRepository } from "./infrastructure/persistence/users/TypeOrmUserRepository";
import { BcryptPasswordHasher } from "./infrastructure/security/BcryptPasswordHasher";

// `npm run seed`: test users, a starter ingredient list and one recipe. Running it again
// changes nothing: everything that already exists is skipped.

const TEST_USERS = [
  { email: "admin@cookta.test", displayName: "Cookta Admin", password: "Admin1234!", role: "admin" as const },
  { email: "user@cookta.test", displayName: "Test User", password: "User1234!", role: "user" as const },
];

const INGREDIENTS: [string, IngredientCategory][] = [
  ["Mushroom", "vegetables"], ["Onion", "vegetables"], ["Garlic", "vegetables"], ["Potato", "vegetables"],
  ["Carrot", "vegetables"], ["Tomato", "vegetables"], ["Cream", "dairyAndEggs"], ["Butter", "dairyAndEggs"],
  ["Egg", "dairyAndEggs"], ["Milk", "dairyAndEggs"], ["Sour cream", "dairyAndEggs"], ["Flour", "baking"],
  ["Sugar", "baking"], ["Salt", "herbsAndSpices"], ["Black pepper", "herbsAndSpices"],
  ["Sweet paprika", "herbsAndSpices"], ["Parsley", "herbsAndSpices"], ["Sunflower oil", "oilsAndFats"],
  ["Beef", "meat"], ["Chicken breast", "meat"], ["Rice", "grainsAndLegumes"], ["Spaghetti", "grainsAndLegumes"],
];

async function seed() {
  const dataSource = await createDataSource(env.db).initialize();
  const users = new TypeOrmUserRepository(dataSource);
  const ingredients = new TypeOrmIngredientRepository(dataSource);
  const recipes = new TypeOrmRecipeRepository(dataSource);
  const ratings = new TypeOrmRatingRepository(dataSource);
  const hasher = new BcryptPasswordHasher();
  const now = new Date();

  for (const testUser of TEST_USERS) {
    if (await users.findByEmail(testUser.email)) continue;
    const user = User.register({
      id: randomUUID(),
      email: testUser.email,
      displayName: testUser.displayName,
      passwordHash: await hasher.hash(testUser.password),
      now,
    });
    await users.save(user);
    // Admins can't register through the API; the seed promotes this one directly.
    if (testUser.role === "admin") await dataSource.getRepository(UserEntity).update({ id: user.id }, { role: "admin" });
  }

  const byName = new Map<string, string>();
  for (const [name, category] of INGREDIENTS) {
    const existing = await ingredients.findByName(name);
    const ingredient = existing ?? Ingredient.create({ id: randomUUID(), name, category });
    if (!existing) await ingredients.save(ingredient);
    byName.set(name, ingredient.id);
  }

  const author = await users.findByEmail("user@cookta.test");
  const admin = await users.findByEmail("admin@cookta.test");
  const [{ count }] = await dataSource.query(`SELECT COUNT(*)::int AS count FROM recipes WHERE title = $1`, [
    "Mushroom cream soup",
  ]);
  if (author && admin && count === 0) {
    const id = (name: string) => byName.get(name)!;
    const recipe = Recipe.create({
      id: randomUUID(),
      authorId: author.id,
      now,
      content: {
        title: "Mushroom cream soup",
        instructions:
          "Fry the onion in butter. Add most of the mushrooms and cook for 10 minutes. Pour in water, simmer for " +
          "15 minutes, then blend. Stir in the cream and season. Fry the remaining mushrooms and put them on top.",
        description: "A creamy soup with whole mushrooms on top.",
        servings: 4,
        totalTimeMinutes: 40,
        difficulty: "easy",
        term: "short",
        cuisines: [],
        imageUrl: null,
        lines: [
          { ingredientId: id("Mushroom"), amount: 50, unit: "dkg", note: null, isOptional: false, group: "Soup" },
          { ingredientId: id("Onion"), amount: 1, unit: "piece", note: "finely chopped", isOptional: false, group: "Soup" },
          { ingredientId: id("Butter"), amount: 3, unit: "dkg", note: null, isOptional: false, group: "Soup" },
          { ingredientId: id("Cream"), amount: 2, unit: "dl", note: null, isOptional: false, group: "Soup" },
          { ingredientId: id("Salt"), amount: null, unit: null, note: null, isOptional: false, group: "Soup" },
          { ingredientId: id("Mushroom"), amount: 10, unit: "dkg", note: "sliced, kept whole", isOptional: false, group: "Topping" },
          { ingredientId: id("Parsley"), amount: 1, unit: "bunch", note: "chopped", isOptional: true, group: "Topping" },
        ],
        steps: [],
      },
    });
    await recipes.save(recipe);
    await ratings.save(
      Rating.create({ id: randomUUID(), recipeId: recipe.id, userId: admin.id, stars: 5, comment: "Great soup!", now }),
    );
  }

  await dataSource.destroy();
  // Passwords never go into the log, test ones included; the README lists the test users.
  logger.info("Seed data is ready. The test users are listed in the README.");
}

const logger = createLogger({ level: env.logLevel, pretty: env.nodeEnv === "development" });

seed().catch((error) => {
  logger.error({ err: error }, "Seeding failed");
  process.exitCode = 1;
});
