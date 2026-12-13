import { DataSource } from "typeorm";
import type { Env } from "../config/env";
import { IngredientEntity } from "./ingredients/IngredientEntity";
import { RatingEntity } from "./ratings/RatingEntity";
import { RecipeEntity } from "./recipes/RecipeEntity";
import { RecipeIngredientEntity } from "./recipes/RecipeIngredientEntity";
import { RecipeStepEntity } from "./recipes/RecipeStepEntity";
import { RecipeStepIngredientEntity } from "./recipes/RecipeStepIngredientEntity";
import { UserEntity } from "./users/UserEntity";

/** The TypeORM connection to PostgreSQL. */
export function createDataSource(config: Env["db"]): DataSource {
  return new DataSource({
    type: "postgres",
    host: config.host,
    port: config.port,
    username: config.user,
    password: config.password,
    database: config.name,
    entities: [
      UserEntity, IngredientEntity, RecipeEntity, RecipeIngredientEntity, RecipeStepEntity,
      RecipeStepIngredientEntity, RatingEntity,
    ],
    // Creates and updates the tables from the entities. Fine for development; production
    // would use migrations instead (see the README).
    synchronize: true,
  });
}
