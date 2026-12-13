# Cookta backend: design document

Exported to `docs/design.pdf` for submission.

## 1. Requirements and domain model

### System description

The Cookta backend lets users of the Cookta cooking app share recipes and take part in a cooking community. Today the app keeps every recipe on the user's phone. Recipes can't be shared, and there is no common format for recipes and ingredients. The backend provides that format and a place to share:
- a shared list of ingredients, which recipes use with a fixed set of units;
- starter recipes imported from TheMealDB;
- community ratings that show which recipes are worth cooking.

Admins moderate the content and keep the ingredient list tidy. The backend holds only what users share; personal data such as the pantry and private recipes stays in the app.

### User stories

1. As a user, I want to search recipes by title or ingredient, so that I can find something to cook with what I have.
2. As a user, I want to share a recipe with its ingredients and instructions, so that others can cook it.
3. As a user, I want to edit or delete my own recipes, so that they stay correct.
4. As a user, I want to rate a recipe with stars and an optional comment, so that others know which recipes are worth cooking.
5. As a user, I want to add a missing ingredient to the shared list, so that I can use it in my recipe.
6. As a user, I want to import a recipe from TheMealDB, so that I don't have to type it in.
7. As an admin, I want to rename or delete duplicate ingredients, so that searches find every recipe.
8. As an admin, I want to remove inappropriate recipes or ratings, so that the content stays appropriate.

### Domain model

#### Entities

| Entity | Attributes |
|---|---|
| **User** | id, email (unique; used to log in), displayName, passwordHash, role (`user` or `admin`), createdAt |
| **Recipe** | id, author (User), title, instructions, description (optional), servings (optional), totalTimeMinutes (optional), difficulty (optional: `easy`, `medium` or `hard`), imageUrl (optional), createdAt, updatedAt |
| **RecipeIngredient** | id, recipe (Recipe), ingredient (Ingredient), amount (optional; empty means "to taste"), unit (required with an amount), note (optional, e.g. "finely chopped"), isOptional, group (optional, e.g. "Topping"), position |
| **Ingredient** | id, name (unique), category |
| **Rating** | id, recipe (Recipe), user (User), stars (1–5), comment (optional), createdAt, updatedAt |

- **Units:** a fixed list: g, dkg, kg, ml, dl, l, tsp, tbsp, piece, pinch, clove, slice, bunch, can.
- **Categories:** vegetables, fruit, dairyAndEggs, meat, fishAndSeafood, grainsAndLegumes, baking, herbsAndSpices, oilsAndFats, condimentsAndSauces, cannedAndJarred, nutsAndSeeds, beverages, brewing, other.
- **Group:** lines with the same group are listed together, in the order the groups first appear, with ungrouped lines first. For example, in a mushroom cream soup some mushrooms are blended into the soup and some are kept whole as a "Topping".

#### Relationships

- User 1–N Recipe: a user authors recipes.
- Recipe 1–N RecipeIngredient: a recipe's ingredient lines.
- Ingredient 1–N RecipeIngredient: through the lines, Recipe and Ingredient are in an N:M relationship.
- User 1–N Rating and Recipe 1–N Rating.

#### Aggregates

- **Recipe** is the aggregate root, and its RecipeIngredient lines belong to it. Lines are created, changed and removed only through the recipe, which guards these rules:
  - a recipe has at least one line;
  - an ingredient appears at most once per group;
  - an amount is positive and has a unit.
- **Rating** is a separate aggregate. Ratings are made by other users and have their own lifecycle, so they refer to a recipe and a user by ID and never change the recipe.
- **User** and **Ingredient** are separate aggregates of a single entity each.

### Business rules

1. A user rates a recipe at most once, with 1–5 stars. Rating it again replaces the earlier rating.
2. Only a recipe's author or an admin can change or delete it.
3. An ingredient can't be deleted while any recipe uses it.

## 2. Architecture

### Layers

```mermaid
flowchart TB
    API["<b>API / Controller</b><br/>RecipeController · IngredientController · AuthController"]
    APP["<b>Application</b><br/>RecipeCommandService · RecipeQueryService · AuthService"]
    DOM["<b>Domain</b><br/>Recipe (aggregate root) · RecipeIngredient · RecipeRepository (interface)"]
    COM["<b>Communication</b><br/>NodemailerEmailSender · MealDbClient"]
    INF["<b>Infrastructure</b><br/>TypeOrmRecipeRepository · RecipeEntity · RedisCache"]

    API -->|calls| APP
    APP -->|uses| DOM
    COM -.->|implements EmailSender, RecipeImportSource| APP
    INF -.->|implements RecipeRepository| DOM
```

Solid arrows show calls, and dashed arrows show which interfaces a layer implements.

| Layer | Classes | Responsibility |
|---|---|---|
| **API / Controller** | `RecipeController`, `IngredientController`, `AuthController` | Receives HTTP requests, checks their shape, calls the application layer and turns the results into DTO responses with the right status codes. |
| **Application** | `RecipeCommandService`, `RecipeQueryService`, `AuthService` (plus `IngredientService` and `RatingService`) | Carries out the use cases: it loads and saves domain objects through repository interfaces, checks who may do what using the domain's rules, and calls the email and import services. |
| **Domain** | `Recipe` (aggregate root), `RecipeIngredient`, `RecipeRepository` (interface) | Holds the business objects and rules, such as the Recipe aggregate with its lines and the rating rules, and depends on neither Express nor TypeORM. |
| **Communication** | `NodemailerEmailSender`, `MealDbClient` | Talks to outside services: it sends emails through Nodemailer with Handlebars templates and calls TheMealDB. |
| **Infrastructure** | `TypeOrmRecipeRepository`, `RecipeEntity`, `RedisCache` | Stores and loads data with TypeORM, keeping persistence entities separate from domain objects and mapping between them; caches with Redis; reads configuration from the environment. |

**Dependency direction.** Dependencies point inward:
- The domain defines the repository interfaces, such as `RecipeRepository`, and Infrastructure implements them.
- The application layer defines the interfaces for outside services, `EmailSender` and `RecipeImportSource`, and Communication implements them.
- The domain doesn't import Express, TypeORM or any other framework.
- One file, `container.ts`, creates the implementations and passes them to the services through their constructors.

### CQRS

**Commands** change data:
- registering;
- creating, updating and deleting recipes;
- rating, and deleting ratings;
- adding, renaming and deleting ingredients;
- importing a recipe.

**Queries** only read:
- listing and searching recipes, and getting one recipe;
- listing ingredients;
- `me`.

Recipes keep commands and queries apart. `RecipeCommandService` changes recipes through the Recipe aggregate, which enforces its rules. `RecipeQueryService` reads the shape the API needs (search results with average ratings), and that's what the Redis cache stores. Both use the same database. Ingredients and ratings are read and written in the same simple shape, so each has a single service.

## 3. Software design

### Folder structure

The five layers are the top-level folders, and each layer is split into feature subfolders.

```
src/
├── api/                               API / Controller layer
│   ├── recipes/                       RecipeController, recipeRoutes, recipeSchemas (Joi)
│   ├── ratings/                       RatingController, ratingSchemas
│   ├── ingredients/                   IngredientController, ingredientSchemas
│   ├── auth/                          AuthController, authSchemas
│   ├── middleware/                    requestLogger, authMiddleware, requireAdmin, validate, errorHandler
│   └── app.ts                         builds the Express app and mounts the routes
├── application/                       Application layer
│   ├── recipes/                       RecipeCommandService, RecipeQueryService, RecipeMapper,
│   │                                  RecipeReadRepository + RecipeCache (interfaces), read models, DTOs
│   ├── ratings/                       RatingService, RatingMapper, DTOs
│   ├── ingredients/                   IngredientService, IngredientMapper, DTOs
│   ├── auth/                          AuthService, UserMapper, PasswordHasher + TokenService (interfaces), DTOs
│   └── shared/                        EmailSender + RecipeImportSource (interfaces), ErrorDto
├── domain/                            Domain layer (no Express, no TypeORM)
│   ├── recipes/                       Recipe, RecipeIngredient, Unit, Difficulty, RecipeRepository (interface)
│   ├── ingredients/                   Ingredient, IngredientCategory, IngredientRepository (interface)
│   ├── ratings/                       Rating, RatingRepository (interface)
│   ├── users/                         User, Role, UserRepository (interface)
│   └── errors/                        DomainError
├── communication/                     Communication layer
│   ├── email/                         NodemailerEmailSender, templates/welcome.hbs
│   └── mealdb/                        MealDbClient
├── infrastructure/                    Infrastructure layer
│   ├── persistence/
│   │   ├── recipes/                   RecipeEntity, RecipeIngredientEntity, RecipePersistenceMapper,
│   │   │                              TypeOrmRecipeRepository, TypeOrmRecipeReadRepository
│   │   ├── ingredients/               IngredientEntity, IngredientPersistenceMapper, TypeOrmIngredientRepository
│   │   ├── ratings/                   RatingEntity, RatingPersistenceMapper, TypeOrmRatingRepository
│   │   ├── users/                     UserEntity, UserPersistenceMapper, TypeOrmUserRepository
│   │   └── dataSource.ts              the TypeORM connection
│   ├── cache/                         RedisCache
│   ├── security/                      BcryptPasswordHasher, JwtTokenService
│   ├── config/                        env (reads and checks the environment variables)
│   └── logging/                       logger
├── container.ts                       creates the implementations and wires them into the services
└── server.ts                          starts the HTTP server
```

### Creating a resource (sequence)

Creating a recipe: `POST /api/v1/recipes`.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client (Cookta app)
    participant AM as authMiddleware
    participant VM as validate(createRecipeSchema)
    participant RC as RecipeController
    participant CS as RecipeCommandService
    participant IR as IngredientRepository
    participant R as Recipe (domain)
    participant RR as RecipeRepository
    participant DB as Database
    participant RRR as RecipeReadRepository
    participant RCa as RecipeCache (Redis)

    C->>AM: POST /api/v1/recipes (JSON body, Bearer token)
    Note over AM: 401 if the token is missing or invalid
    AM->>VM: next(), with req.user
    Note over VM: Joi checks the body, 400 if it's invalid
    VM->>RC: next()
    RC->>CS: create(CreateRecipeRequest, user)
    CS->>IR: findByIds(ingredient IDs)
    IR-->>CS: ingredients (400 if one is unknown)
    CS->>R: Recipe.create(…)
    Note over R: checks its rules: at least one line,<br/>an ingredient once per group, amounts with units
    R-->>CS: recipe
    CS->>RR: save(recipe)
    RR->>DB: INSERT recipe + recipe_ingredient (one transaction)
    DB-->>RR: ok
    CS->>RCa: invalidate the cached recipe lists
    CS->>RRR: findDetails(id)
    RRR->>DB: SELECT recipe, lines, ingredient names, author
    RRR-->>CS: RecipeDetails
    Note over CS: RecipeMapper.toDto(details)
    CS-->>RC: RecipeDto
    RC-->>C: 201 Created, RecipeDto as JSON
```

Errors thrown at any step reach the central `errorHandler`, which answers with `{ "error": { "code", "message" } }` and the matching status code.

### DTOs and mappers

**Request DTOs** (checked by the Joi schemas):

| DTO | Fields |
|---|---|
| `RegisterRequest` | email, displayName, password |
| `LoginRequest` | email, password |
| `CreateRecipeRequest` | title, instructions, description?, servings?, totalTimeMinutes?, difficulty?, imageUrl?, ingredients (`RecipeIngredientInput[]`, at least one) |
| `RecipeIngredientInput` | ingredientId, amount?, unit?, note?, isOptional, group? (the order in the array is the lines' position) |
| `UpdateRecipeRequest` | the same fields as `CreateRecipeRequest`, all optional; only the fields sent change, and `ingredients`, if sent, replaces all lines |
| `RecipeSearchQuery` | search? (matches the title or an ingredient name), page? (default 1), pageSize? (default 20, at most 100) |
| `ImportRecipeRequest` | mealDbId (TheMealDB's meal ID) |
| `CreateIngredientRequest` | name, category |
| `UpdateIngredientRequest` | name, category |
| `RateRecipeRequest` | stars, comment? |

**Response DTOs:**

| DTO | Fields |
|---|---|
| `UserDto` | id, email, displayName, role (never the password hash) |
| `AuthResponse` | token, user (`UserDto`) |
| `AuthorDto` | id, displayName |
| `RecipeSummaryDto` | id, title, description, servings, totalTimeMinutes, difficulty, imageUrl, author (`AuthorDto`), averageRating, ratingCount |
| `RecipeDto` | the `RecipeSummaryDto` fields, plus instructions, ingredients (`RecipeIngredientDto[]`), createdAt, updatedAt |
| `RecipeIngredientDto` | ingredient (`IngredientDto`), amount, unit, note, isOptional, group |
| `IngredientDto` | id, name, category |
| `RatingDto` | id, recipeId, author (`AuthorDto`), stars, comment, createdAt, updatedAt |
| `PagedResponse<T>` | items (`T[]`), page, pageSize, totalItems |
| `ErrorDto` | error: { code, message } |

An import answers with a `RecipeDto`, like creating a recipe.

**Mappers:**
- **Application layer, between domain or read models and DTOs:**
  - `UserMapper`: `User` → `UserDto`.
  - `RecipeMapper`: `RecipeSummary` → `RecipeSummaryDto`, `RecipeDetails` → `RecipeDto`, and `CreateRecipeRequest` → input for `Recipe.create`.
  - `IngredientMapper` and `RatingMapper`.
- **Infrastructure, between domain objects and TypeORM entities:**
  - `RecipePersistenceMapper`: `Recipe` ↔ `RecipeEntity` + `RecipeIngredientEntity`.
  - `IngredientPersistenceMapper`, `RatingPersistenceMapper` and `UserPersistenceMapper`.

`RecipeSummary` and `RecipeDetails` are **read models**: plain objects in the shape `RecipeReadRepository` returns, already containing names and average ratings.

### Class diagram (recipes)

The recipe feature. The other features follow the same pattern, with one service each.

```mermaid
classDiagram
    class RecipeController {
        +list(req, res)
        +get(req, res)
        +create(req, res)
        +update(req, res)
        +delete(req, res)
    }
    class RecipeCommandService {
        +create(request, user) RecipeDto
        +update(id, request, user) RecipeDto
        +delete(id, user) void
        +importFromMealDb(mealDbId, user) RecipeDto
    }
    class RecipeQueryService {
        +list(query) PagedResponse~RecipeSummaryDto~
        +get(id) RecipeDto
    }
    class Recipe {
        -lines: List~RecipeIngredient~
        +create(…)$ Recipe
        +replaceContent(…) void
        +canBeChangedBy(user) boolean
    }
    class RecipeIngredient
    class RecipeRepository {
        <<interface>>
        +findById(id) Recipe
        +save(recipe) void
        +delete(id) void
    }
    class IngredientRepository {
        <<interface>>
        +findByIds(ids) List~Ingredient~
    }
    class RecipeReadRepository {
        <<interface>>
        +search(query) Page~RecipeSummary~
        +findDetails(id) RecipeDetails
    }
    class RecipeCache {
        <<interface>>
        +get(key)
        +set(key, value, ttlSeconds)
        +invalidateLists()
    }
    class RecipeImportSource {
        <<interface>>
        +findMeal(mealDbId) ImportedMeal
    }
    class RecipeMapper
    class TypeOrmRecipeRepository
    class TypeOrmRecipeReadRepository
    class RedisCache
    class MealDbClient

    RecipeController --> RecipeCommandService
    RecipeController --> RecipeQueryService
    RecipeCommandService --> RecipeRepository
    RecipeCommandService --> IngredientRepository
    RecipeCommandService --> RecipeReadRepository
    RecipeCommandService --> RecipeCache
    RecipeCommandService --> RecipeImportSource
    RecipeQueryService --> RecipeReadRepository
    RecipeQueryService --> RecipeCache
    RecipeCommandService ..> Recipe
    RecipeCommandService ..> RecipeMapper
    RecipeQueryService ..> RecipeMapper
    Recipe "1" *-- "1..*" RecipeIngredient
    TypeOrmRecipeRepository ..|> RecipeRepository
    TypeOrmRecipeReadRepository ..|> RecipeReadRepository
    RedisCache ..|> RecipeCache
    MealDbClient ..|> RecipeImportSource
```

## 4. System design and database

### System overview

### Entity–relationship diagram

### Data dictionary

### Environment variables

## 5. REST API

### Endpoints

### Example request and response

### Error format

## 6. Authentication

## 7. Prototype compared with the design
