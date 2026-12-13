import { randomUUID } from "node:crypto";
import { User } from "./domain/users/User";
import { env } from "./infrastructure/config/env";
import { createLogger } from "./infrastructure/logging/logger";
import { createDataSource } from "./infrastructure/persistence/dataSource";
import { TypeOrmIngredientRepository } from "./infrastructure/persistence/ingredients/TypeOrmIngredientRepository";
import { TypeOrmRecipeRepository } from "./infrastructure/persistence/recipes/TypeOrmRecipeRepository";
import { UserEntity } from "./infrastructure/persistence/users/UserEntity";
import { TypeOrmUserRepository } from "./infrastructure/persistence/users/TypeOrmUserRepository";
import { BcryptPasswordHasher } from "./infrastructure/security/BcryptPasswordHasher";
import { catalogIngredients, catalogRecipes, readCatalogFiles } from "./seedCatalog";

// `npm run seed`: the test users and the Cookta app's catalog (213 ingredients, 9 recipes).
// Running it again changes nothing: everything that already exists is skipped.

const TEST_USERS = [
  { email: "admin@cookta.test", displayName: "Cookta Admin", password: "Admin1234!", role: "admin" as const },
  { email: "user@cookta.test", displayName: "Test User", password: "User1234!", role: "user" as const },
];

async function seed() {
  const dataSource = await createDataSource(env.db).initialize();
  const users = new TypeOrmUserRepository(dataSource);
  const ingredients = new TypeOrmIngredientRepository(dataSource);
  const recipes = new TypeOrmRecipeRepository(dataSource);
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

  // The app's catalog (seed/*.json), authored by the admin. IDs come from the files' slugs,
  // so a fresh database always gets the same ones.
  const admin = await users.findByEmail("admin@cookta.test");
  if (!admin) throw new Error("The admin test user is missing.");
  const catalog = readCatalogFiles();
  const catalogItems = catalogIngredients(catalog.ingredients);
  for (const ingredient of catalogItems) {
    if (await ingredients.findById(ingredient.id)) continue;
    const sameName = await ingredients.findByName(ingredient.name);
    if (sameName) {
      throw new Error(
        `"${sameName.name}" already exists with another ID. Reset the database (docker compose down -v) and seed again.`,
      );
    }
    await ingredients.save(ingredient);
  }
  for (const recipe of catalogRecipes(catalog.recipes, catalogItems, admin.id)) {
    if (!(await recipes.exists(recipe.id))) await recipes.save(recipe);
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
