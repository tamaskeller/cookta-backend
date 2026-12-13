# Cookta backend: design document

Submitted as a PDF in `docs/` (`design-vN.pdf`, the highest N is the latest).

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
│   ├── middleware/                    requestLogger, authMiddleware, requireAdmin, validate, uuidParam, errorHandler
│   └── app.ts                         builds the Express app and mounts the routes
├── application/                       Application layer
│   ├── recipes/                       RecipeCommandService, RecipeQueryService, RecipeMapper, measureParser,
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
├── server.ts                          starts the HTTP server
└── seed.ts                            test users, ingredients and a sample recipe (npm run seed)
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
    Note over CS,R: Recipe checks its rules: at least one line,<br/>an ingredient once per group, amounts with units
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
        +exists(id) boolean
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

```mermaid
flowchart LR
    C["Client<br/>Cookta iOS app, Postman"]
    API["API server<br/>Node.js + Express + TypeScript"]
    DB[("PostgreSQL<br/>via TypeORM")]
    R[("Redis<br/>recipe list cache")]
    M["Email service<br/>Ethereal (test SMTP)"]
    X["External API<br/>TheMealDB"]

    C -->|"HTTP(S) + JSON, JWT in the Authorization header"| API
    API -->|SQL| DB
    API -->|"cache-aside, 60 s TTL"| R
    API -->|"SMTP via Nodemailer"| M
    API -->|"HTTPS via fetch"| X
```

- **HTTP and HTTPS.** Locally the server speaks plain HTTP on `localhost`. In a deployment it runs behind HTTPS, which the iOS app requires for anything other than localhost.
- **CORS.** The `cors()` middleware allows one origin, set in `CORS_ORIGIN`. Browser-based clients need this; the iOS app isn't affected by CORS.
- **Docker.** `docker-compose.yml` runs PostgreSQL (on host port 5433) and Redis. The API runs with `npm run dev`.

### Entity–relationship diagram

```mermaid
erDiagram
    users ||--o{ recipes : "authors"
    users ||--o{ ratings : "gives"
    recipes ||--|{ recipe_ingredients : "has"
    ingredients ||--o{ recipe_ingredients : "used in"
    recipes ||--o{ ratings : "receives"

    users {
        uuid id PK
        varchar email UK
        varchar display_name
        varchar password_hash
        user_role role
        timestamptz created_at
    }
    recipes {
        uuid id PK
        uuid author_id FK
        varchar title
        text description
        text instructions
        integer servings
        integer total_time_minutes
        recipe_difficulty difficulty
        varchar image_url
        timestamptz created_at
        timestamptz updated_at
    }
    recipe_ingredients {
        uuid id PK
        uuid recipe_id FK
        uuid ingredient_id FK
        integer position
        double_precision amount
        measurement_unit unit
        varchar note
        boolean is_optional
        varchar group_name
    }
    ingredients {
        uuid id PK
        varchar name UK
        ingredient_category category
    }
    ratings {
        uuid id PK
        uuid recipe_id FK
        uuid user_id FK
        smallint stars
        varchar comment
        timestamptz created_at
        timestamptz updated_at
    }
```

### Data dictionary

The enum types are PostgreSQL enums:
- `user_role`: `user`, `admin`.
- `recipe_difficulty`: `easy`, `medium`, `hard`.
- `measurement_unit`: the units in section 1.
- `ingredient_category`: the categories in section 1.

**users**

| Column | Type | Required | Unique | Foreign key |
|---|---|---|---|---|
| id | uuid | yes | yes (PK) | |
| email | varchar(254) | yes | yes | |
| display_name | varchar(100) | yes | no | |
| password_hash | varchar(100) | yes | no | |
| role | user_role, default `user` | yes | no | |
| created_at | timestamptz, default now() | yes | no | |

**recipes**

| Column | Type | Required | Unique | Foreign key |
|---|---|---|---|---|
| id | uuid | yes | yes (PK) | |
| author_id | uuid | yes | no | users.id |
| title | varchar(200) | yes | no | |
| description | text | no | no | |
| instructions | text | yes | no | |
| servings | integer (> 0) | no | no | |
| total_time_minutes | integer (> 0) | no | no | |
| difficulty | recipe_difficulty | no | no | |
| image_url | varchar(500) | no | no | |
| created_at | timestamptz, default now() | yes | no | |
| updated_at | timestamptz, default now() | yes | no | |

**recipe_ingredients**

| Column | Type | Required | Unique | Foreign key |
|---|---|---|---|---|
| id | uuid | yes | yes (PK) | |
| recipe_id | uuid | yes | together with position | recipes.id |
| ingredient_id | uuid | yes | no | ingredients.id |
| position | integer | yes | together with recipe_id | |
| amount | double precision (> 0) | no (empty means "to taste") | no | |
| unit | measurement_unit | only with an amount | no | |
| note | varchar(200) | no | no | |
| is_optional | boolean, default false | yes | no | |
| group_name | varchar(100) | no | no | |

The rule "an ingredient at most once per group" is enforced by the Recipe aggregate, not by a constraint.

**ingredients**

| Column | Type | Required | Unique | Foreign key |
|---|---|---|---|---|
| id | uuid | yes | yes (PK) | |
| name | varchar(100) | yes | yes; the service also rejects names that differ only in letter case | |
| category | ingredient_category, default `other` | yes | no | |

**ratings**

| Column | Type | Required | Unique | Foreign key |
|---|---|---|---|---|
| id | uuid | yes | yes (PK) | |
| recipe_id | uuid | yes | together with user_id | recipes.id |
| user_id | uuid | yes | together with recipe_id | users.id |
| stars | smallint (1–5) | yes | no | |
| comment | varchar(500) | no | no | |
| created_at | timestamptz, default now() | yes | no | |
| updated_at | timestamptz, default now() | yes | no | |

### Delete behaviour and indexes

| Foreign key | On delete | Why |
|---|---|---|
| recipe_ingredients.recipe_id → recipes | CASCADE | Lines are part of the Recipe aggregate and have no meaning without it. |
| ratings.recipe_id → recipes | CASCADE | A rating belongs to the recipe it rates. |
| recipe_ingredients.ingredient_id → ingredients | RESTRICT | Business rule 3: an ingredient can't be deleted while a recipe uses it. |
| recipes.author_id → users | RESTRICT | The API doesn't delete users. RESTRICT protects their recipes. |
| ratings.user_id → users | RESTRICT | The same reason. |

**Indexes:**
- primary keys on every `id`;
- unique `users.email` (used to log in);
- unique `ingredients.name`;
- unique `(ratings.recipe_id, ratings.user_id)`, which enforces business rule 1 and also serves lookups by recipe;
- unique `(recipe_ingredients.recipe_id, recipe_ingredients.position)`;
- `recipe_ingredients.ingredient_id`, for the "is this ingredient in use?" check and the search by ingredient;
- `recipes.author_id`.

### Environment variables

`.env.example` is at the repository root. The real `.env` is never committed.

| Variable | Purpose |
|---|---|
| `PORT` | The HTTP port of the API |
| `NODE_ENV` | `development` or `production` |
| `CORS_ORIGIN` | The one origin allowed by CORS |
| `LOG_LEVEL` | The logger's minimum level |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | The PostgreSQL connection |
| `REDIS_URL` | The Redis connection |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Signing key and lifetime of the login token |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | The email service. With an empty user, an Ethereal test account is created on start. |
| `MEALDB_BASE_URL` | TheMealDB's API address |

## 5. REST API

### Endpoints

Every URL starts with `/api/v1`. "user" means any logged-in user. Reading is public; writing needs a login (a JWT in the `Authorization: Bearer …` header). Every endpoint can also answer 500.

| Method | URL | Description | Role | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/register` | Register and log in at once; sends the welcome email | public | 201 `AuthResponse` | 400, 409 (email taken) |
| POST | `/api/v1/auth/login` | Log in | public | 200 `AuthResponse` | 400, 401 |
| GET | `/api/v1/auth/me` | The logged-in user | user | 200 `UserDto` | 401 |
| GET | `/api/v1/recipes?search=&page=&pageSize=` | Search and list recipes, a page at a time (cached in Redis) | public | 200 `PagedResponse<RecipeSummaryDto>` | 400 |
| GET | `/api/v1/recipes/{id}` | One recipe with its lines | public | 200 `RecipeDto` | 404 |
| POST | `/api/v1/recipes` | Share a recipe | user | 201 `RecipeDto` | 400, 401 |
| PATCH | `/api/v1/recipes/{id}` | Change a recipe (only the fields sent) | author or admin | 200 `RecipeDto` | 400, 401, 403, 404 |
| DELETE | `/api/v1/recipes/{id}` | Delete a recipe with its lines and ratings | author or admin | 204 | 401, 403, 404 |
| POST | `/api/v1/recipes/import` | Import a recipe from TheMealDB | user | 201 `RecipeDto` | 400, 401, 404 (no such meal), 502 (TheMealDB failed) |
| GET | `/api/v1/recipes/{id}/ratings` | A recipe's ratings | public | 200 `RatingDto[]` | 404 |
| PUT | `/api/v1/recipes/{id}/rating` | Set my rating: creates it or replaces my earlier one | user | 200 `RatingDto` | 400, 401, 404 |
| DELETE | `/api/v1/ratings/{id}` | Remove a rating (moderation) | admin | 204 | 401, 403, 404 |
| GET | `/api/v1/ingredients?search=` | List or search the shared ingredients | public | 200 `IngredientDto[]` | 400 |
| POST | `/api/v1/ingredients` | Add a missing ingredient | user | 201 `IngredientDto` | 400, 401, 409 (name taken) |
| PATCH | `/api/v1/ingredients/{id}` | Rename or recategorise an ingredient | admin | 200 `IngredientDto` | 400, 401, 403, 404, 409 |
| DELETE | `/api/v1/ingredients/{id}` | Delete an ingredient no recipe uses | admin | 204 | 401, 403, 404, 409 (in use) |

**Recipes are the main resource:** list, one item, create, update and delete, plus `register`, `login` and `me`.

**User stories covered:**

| Story | Endpoint |
|---|---|
| 1 | `GET /recipes?search=` |
| 2 | `POST /recipes` |
| 3 | `PATCH /recipes/{id}` and `DELETE /recipes/{id}` |
| 4 | `PUT /recipes/{id}/rating` |
| 5 | `POST /ingredients` |
| 6 | `POST /recipes/import` |
| 7 | `PATCH /ingredients/{id}` and `DELETE /ingredients/{id}` |
| 8 | `DELETE /recipes/{id}` (as admin) and `DELETE /ratings/{id}` |

**Importing from TheMealDB:**
- Each ingredient is matched by name, ignoring letter case. If it isn't found, it's created with the category `other`.
- Measures like "200g" or "1 tsp" become an amount and a unit.
- Any other measure becomes "to taste", with the original text kept in the line's note.
- The title, instructions and image come from the meal.

### Example request and response

```http
POST /api/v1/recipes
Authorization: Bearer eyJhbGciOiJIUzI1NiIs…
Content-Type: application/json

{
  "title": "Mushroom cream soup",
  "instructions": "Fry the onion, add the mushrooms, simmer, blend, finish with cream.",
  "servings": 4,
  "totalTimeMinutes": 40,
  "difficulty": "easy",
  "ingredients": [
    { "ingredientId": "8c1d…", "amount": 50, "unit": "dkg", "group": "Soup" },
    { "ingredientId": "8c1d…", "amount": 10, "unit": "dkg", "group": "Topping", "note": "sliced, kept whole" },
    { "ingredientId": "2f9a…", "amount": 2, "unit": "dl", "group": "Soup" },
    { "ingredientId": "77b0…", "isOptional": false, "group": "Soup" }
  ]
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "5b6e…",
  "title": "Mushroom cream soup",
  "description": null,
  "servings": 4,
  "totalTimeMinutes": 40,
  "difficulty": "easy",
  "imageUrl": null,
  "author": { "id": "a41c…", "displayName": "Tamás K." },
  "averageRating": null,
  "ratingCount": 0,
  "instructions": "Fry the onion, add the mushrooms, simmer, blend, finish with cream.",
  "ingredients": [
    { "ingredient": { "id": "8c1d…", "name": "Mushroom", "category": "vegetables" }, "amount": 50, "unit": "dkg", "note": null, "isOptional": false, "group": "Soup" },
    { "ingredient": { "id": "8c1d…", "name": "Mushroom", "category": "vegetables" }, "amount": 10, "unit": "dkg", "note": "sliced, kept whole", "isOptional": false, "group": "Topping" },
    { "ingredient": { "id": "2f9a…", "name": "Cream", "category": "dairyAndEggs" }, "amount": 2, "unit": "dl", "note": null, "isOptional": false, "group": "Soup" },
    { "ingredient": { "id": "77b0…", "name": "Salt", "category": "herbsAndSpices" }, "amount": null, "unit": null, "note": null, "isOptional": false, "group": "Soup" }
  ],
  "createdAt": "2026-12-13T10:00:00.000Z",
  "updatedAt": "2026-12-13T10:00:00.000Z"
}
```

### Error format

Every error has the same shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "\"ingredients\" must contain at least 1 item" } }
```

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | The body or query fails its Joi schema, or a domain rule is broken |
| 401 | `UNAUTHORIZED` | The token is missing, invalid or expired, or the login is wrong |
| 403 | `FORBIDDEN` | Logged in, but not allowed: not the author, or not an admin |
| 404 | `NOT_FOUND` | The resource doesn't exist |
| 409 | `CONFLICT` | A duplicate (email, ingredient name), or an ingredient still in use |
| 502 | `EXTERNAL_SERVICE_ERROR` | TheMealDB failed or couldn't be reached |
| 500 | `INTERNAL_ERROR` | Anything unexpected. The details go to the log, never to the client. |

## 6. Authentication

Authentication (AUTH) answers who the caller is: a user proves their identity with an email and password, the server checks the password against its bcrypt hash, and it issues a login token. OAuth2 is an authorization framework: it lets an application act for a user at another service ("Sign in with Google") through access tokens from that service's authorization server, without the application ever seeing the user's password there. This prototype uses its own email-and-password authentication, not OAuth2. After a successful login the server issues a JWT, signed with HS256, that holds the user's ID and role and expires after one hour; the client sends it in the `Authorization: Bearer` header, and `authMiddleware` checks the signature on every protected request. JWT was chosen over server-side sessions because the main client is a mobile app, which stores a token easily and uses no cookies; the server stays stateless (no session store), and the role in the token lets `requireAdmin` decide without a database lookup. The trade-off is that a token can't be revoked before it expires, which the short one-hour lifetime limits.

## 7. Prototype compared with the design

The prototype follows the design's layers, entities and endpoints, with a few small differences. PostgreSQL is mapped to port 5433 on the host, because a locally installed PostgreSQL already used 5432, and passwords are hashed with bcryptjs, the same bcrypt algorithm in plain JavaScript, so nothing native has to build. Rating changes also clear the cached recipe lists, since the lists show average ratings, and if Redis is down the API keeps working without the cache. A few helpers were added that the design didn't list: an `exists` check on `RecipeRepository` (so rating doesn't load a whole recipe), a parameter check that answers 404 for malformed IDs, the measure parser for imports and the seed script with the test users.
