# Cookta backend: design document

Submitted as a PDF in `docs/` (`design-vN.pdf`, the highest N is the latest).

## 1. Requirements and domain model

### System description

The Cookta backend lets users of the Cookta cooking app share recipes and take part in a cooking community. Today the app keeps every recipe on the user's phone, so recipes can't be shared, and there is no common format for recipes and ingredients. The backend provides that format and a place to share:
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
| **Recipe** | id, author (User), title, instructions (optional), description (optional), servings (optional), totalTimeMinutes (optional), difficulty (optional: `easy`, `medium` or `hard`), term (optional: `short`, `rapid` for recipes that need fast reactions, or `long` for recipes that span days), cuisines, imageUrl (optional), createdAt, updatedAt |
| **RecipeIngredient** | id, recipe (Recipe), ingredient (Ingredient), amount (optional; empty means "to taste"), unit (required with an amount), note (optional, e.g. "finely chopped"), isOptional, group (optional, e.g. "Topping"), position |
| **RecipeStep** | id, recipe (Recipe), position, description, tips (optional), activeSeconds (optional; hands-on time), waitingSeconds (optional; e.g. simmering) |
| **RecipeStepIngredient** | id, step (RecipeStep), ingredient (Ingredient), amount (optional), unit (required with an amount), position |
| **Ingredient** | id, name (unique), category, unit (optional; the default unit), parent (Ingredient, optional; the ingredient it's a variant of), cuisines, dietaryClass (optional), allergens |
| **Rating** | id, recipe (Recipe), user (User), stars (1–5), comment (optional), createdAt, updatedAt |

- **Units:** a fixed list: g, dkg, kg, ml, dl, l, tsp, tbsp, piece, pinch, clove, slice, bunch, can. They convert only within a family: mass (g, dkg, kg), volume (ml, dl, l, tsp, tbsp), or a count unit on its own. An ingredient's default unit fixes its family.
- **Tags:** cuisines (hungarian, centralEuropean, italian, french, mediterranean, middleEastern, indian, eastAsian, southeastAsian, mexican, american, other), dietary class (plantBased, vegetarian, meatOrFish) and the 14 EU allergens.
- **Languages:** texts are written in English, and catalog items can carry Hungarian translations of their names, titles, descriptions, instructions, notes, groups, steps and tips.
- **Categories:** vegetables, fruit, dairyAndEggs, meat, fishAndSeafood, grainsAndLegumes, baking, herbsAndSpices, oilsAndFats, condimentsAndSauces, cannedAndJarred, nutsAndSeeds, beverages, brewing, other.
- **Group:** lines with the same group are listed together, in the order the groups first appear, with ungrouped lines first. For example, in a mushroom cream soup some mushrooms are blended into the soup and some are kept whole as a "Topping".

#### Relationships

- User 1–N Recipe: a user authors recipes.
- Recipe 1–N RecipeIngredient: a recipe's ingredient lines.
- Recipe 1–N RecipeStep, and RecipeStep 1–N RecipeStepIngredient: a recipe's method, step by step.
- Ingredient 1–N RecipeIngredient: through the lines, Recipe and Ingredient are in an N:M relationship.
- User 1–N Rating and Recipe 1–N Rating.
- Ingredient 1–N Ingredient: variants ("Red onion" is a variant of "Onion").

#### Aggregates

- **Recipe** is the aggregate root, and its RecipeIngredient lines and RecipeSteps belong to it. They are created, changed and removed only through the recipe, which guards these rules:
  - a recipe has at least one line, and instructions or at least one step;
  - an ingredient appears at most once per group;
  - an amount is positive and has a unit;
  - a step has a description, positive times, and uses only the recipe's own ingredients.
  
  `RecipeCommandService` also checks that every unit fits its ingredient's unit family, since that needs the ingredients.
- **Rating** is a separate aggregate. Ratings are made by other users and have their own lifecycle, so they refer to a recipe and a user by ID and never change the recipe.
- **User** and **Ingredient** are separate aggregates of a single entity each. Variants form a tree at most three levels deep, and a variant's unit is in its parent's family; `IngredientService` checks this against the whole list.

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

Recipes keep them apart: `RecipeCommandService` changes recipes through the Recipe aggregate, which enforces its rules, while `RecipeQueryService` reads the shape the API needs (search results with average ratings), which is what the Redis cache stores. Both use the same database. Ingredients and ratings are read and written in the same simple shape, so each has a single service.

## 3. Software design

### Folder structure

The five layers are the top-level folders, and each layer is split into feature subfolders.

```
src/
├── api/              recipes/ · ratings/ · ingredients/ · auth/ · middleware/ · app.ts
├── application/      recipes/ · ratings/ · ingredients/ · auth/ · shared/
├── domain/           recipes/ · ingredients/ · ratings/ · users/ · errors/
├── communication/    email/ · mealdb/
├── infrastructure/   persistence/ (a folder per feature) · cache/ · security/ · config/ · logging/
├── container.ts      wires the implementations into the services (dependency injection)
├── server.ts         starts the HTTP server
└── seed.ts           test data (npm run seed)
```

A feature folder holds that layer's classes for the feature. For example, `api/recipes/` holds `RecipeController`, the routes and the Joi schemas; `application/recipes/` holds both recipe services, `RecipeMapper` and the `RecipeReadRepository` and `RecipeCache` interfaces; `infrastructure/persistence/recipes/` holds the TypeORM entities, the persistence mapper and both repositories.

### DTOs and mappers

**Request DTOs** (checked by the Joi schemas):

| DTO | Fields |
|---|---|
| `RegisterRequest` | email, displayName, password |
| `LoginRequest` | email, password |
| `CreateRecipeRequest` | title, instructions?, description?, servings?, totalTimeMinutes?, difficulty?, term?, cuisines?, imageUrl?, ingredients (`RecipeIngredientInput[]`, at least one), steps? (`RecipeStepInput[]`), translations? |
| `RecipeIngredientInput` | ingredientId, amount?, unit?, note?, isOptional, group?, translations? (the order in the array is the lines' position) |
| `RecipeStepInput` | description, tips?, activeSeconds?, waitingSeconds?, ingredients? (`StepIngredientInput[]`: ingredientId, amount?, unit?), translations? |
| `UpdateRecipeRequest` | the same fields as `CreateRecipeRequest`, all optional; only the fields sent change, and `ingredients` or `steps`, if sent, replace all of them |
| `RecipeSearchQuery` | search? (matches the title or an ingredient name), page? (default 1), pageSize? (default 20, at most 100) |
| `ImportRecipeRequest` | mealDbId (TheMealDB's meal ID) |
| `CreateIngredientRequest` | name, category?; from admins also unit?, parentId?, cuisines?, dietaryClass?, allergens?, translations? |
| `UpdateIngredientRequest` | the same fields, all optional |
| `RateRecipeRequest` | stars, comment? |

**Response DTOs:**

| DTO | Fields |
|---|---|
| `UserDto` | id, email, displayName, role (never the password hash) |
| `AuthResponse` | token, user (`UserDto`) |
| `AuthorDto` | id, displayName |
| `RecipeSummaryDto` | id, title, description, servings, totalTimeMinutes, difficulty, imageUrl, author (`AuthorDto`), averageRating, ratingCount |
| `RecipeDto` | the `RecipeSummaryDto` fields, plus instructions, term, cuisines, ingredients (`RecipeIngredientDto[]`), steps (`RecipeStepDto[]`), translations, createdAt, updatedAt |
| `RecipeIngredientDto` | ingredient (`IngredientDto`), amount, unit, note, isOptional, group, translations |
| `RecipeStepDto` | id, description, tips, activeSeconds, waitingSeconds, ingredients (ingredientId, amount, unit), translations |
| `IngredientDto` | id, name, category, unit, parentId, cuisines, dietaryClass, allergens, translations |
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
  - `RecipePersistenceMapper`: `Recipe` ↔ `RecipeEntity` + `RecipeIngredientEntity` + `RecipeStepEntity` + `RecipeStepIngredientEntity`.
  - `IngredientPersistenceMapper`, `RatingPersistenceMapper` and `UserPersistenceMapper`.

`RecipeSummary` and `RecipeDetails` are **read models**: plain objects in the shape `RecipeReadRepository` returns, already containing names and average ratings.

### Creating a resource (sequence)

Creating a recipe: `POST /api/v1/recipes`.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client<br/>(Cookta app)
    participant AM as auth<br/>Middleware
    participant VM as validate(<br/>createRecipeSchema)
    participant RC as Recipe<br/>Controller
    participant CS as RecipeCommand<br/>Service
    participant IR as Ingredient<br/>Repository
    participant R as Recipe<br/>(domain)
    participant RR as Recipe<br/>Repository
    participant DB as Database
    participant RRR as RecipeRead<br/>Repository
    participant RCa as RecipeCache<br/>(Redis)

    C->>AM: POST /api/v1/recipes (JSON body, Bearer token)
    Note over AM,VM: 401 if the token is missing or invalid
    AM->>VM: next(), with req.user
    Note over VM,RC: Joi checks the body, 400 if it's invalid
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
    Note over RC,CS: RecipeMapper.toDto(details)
    CS-->>RC: RecipeDto
    RC-->>C: 201 Created, RecipeDto as JSON
```

Errors thrown at any step reach the central `errorHandler`, which answers with `{ "error": { "code", "message" } }` and the matching status code.

The class diagram of the recipe feature (an optional part of task 3) is in the appendix, on a landscape page.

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
    recipes ||--o{ recipe_steps : "has"
    recipe_steps ||--o{ recipe_step_ingredients : "uses"
    ingredients ||--o{ recipe_step_ingredients : "used in"
    ingredients |o--o{ ingredients : "variants"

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
        recipe_term term
        text_array cuisines
        varchar image_url
        jsonb translations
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
        jsonb translations
    }
    ingredients {
        uuid id PK
        varchar name UK
        ingredient_category category
        measurement_unit unit
        uuid parent_id FK
        text_array cuisines
        dietary_class dietary_class
        text_array allergens
        jsonb translations
    }
    recipe_steps {
        uuid id PK
        uuid recipe_id FK
        integer position
        text description
        text tips
        integer active_seconds
        integer waiting_seconds
        jsonb translations
    }
    recipe_step_ingredients {
        uuid id PK
        uuid step_id FK
        uuid ingredient_id FK
        integer position
        double_precision amount
        measurement_unit unit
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
- `recipe_term`: `short`, `rapid`, `long`.
- `dietary_class`: `plantBased`, `vegetarian`, `meatOrFish`.

Cuisines and allergens are `text[]` arrays (default empty) of the values in section 1. A `translations` column (`jsonb`, default `{}`) holds a row's text fields in other languages, for example `{ "hu": { "name": "Túró" } }`.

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
| instructions | text | no (a recipe has instructions or steps) | no | |
| servings | integer (> 0) | no | no | |
| total_time_minutes | integer (> 0) | no | no | |
| difficulty | recipe_difficulty | no | no | |
| term | recipe_term | no | no | |
| cuisines | text[], default empty | yes | no | |
| image_url | varchar(500) | no | no | |
| translations | jsonb: title, description, instructions | yes | no | |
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
| translations | jsonb: note, group | yes | no | |

The rule "an ingredient at most once per group" is enforced by the Recipe aggregate, not by a constraint.

**ingredients**

| Column | Type | Required | Unique | Foreign key |
|---|---|---|---|---|
| id | uuid | yes | yes (PK) | |
| name | varchar(100) | yes | yes; the service also rejects names that differ only in letter case | |
| category | ingredient_category, default `other` | yes | no | |
| unit | measurement_unit | no (users add ingredients without one; the app skips them until an admin completes them) | no | |
| parent_id | uuid | no | no | ingredients.id |
| cuisines | text[], default empty | yes | no | |
| dietary_class | dietary_class | no | no | |
| allergens | text[], default empty | yes | no | |
| translations | jsonb: name | yes | no | |

**recipe_steps**

| Column | Type | Required | Unique | Foreign key |
|---|---|---|---|---|
| id | uuid | yes | yes (PK) | |
| recipe_id | uuid | yes | together with position | recipes.id |
| position | integer | yes | together with recipe_id | |
| description | text | yes | no | |
| tips | text | no | no | |
| active_seconds | integer (> 0) | no | no | |
| waiting_seconds | integer (> 0) | no | no | |
| translations | jsonb: description, tips | yes | no | |

**recipe_step_ingredients**

| Column | Type | Required | Unique | Foreign key |
|---|---|---|---|---|
| id | uuid | yes | yes (PK) | |
| step_id | uuid | yes | together with position | recipe_steps.id |
| ingredient_id | uuid | yes | no | ingredients.id |
| position | integer | yes | together with step_id | |
| amount | double precision (> 0) | no | no | |
| unit | measurement_unit | only with an amount | no | |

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
| recipe_steps.recipe_id → recipes | CASCADE | Steps are part of the Recipe aggregate. |
| recipe_step_ingredients.step_id → recipe_steps | CASCADE | A step's ingredients belong to the step. |
| recipe_ingredients.ingredient_id → ingredients | RESTRICT | Business rule 3: an ingredient can't be deleted while a recipe uses it. |
| recipe_step_ingredients.ingredient_id → ingredients | RESTRICT | The same rule, for steps. |
| ingredients.parent_id → ingredients | RESTRICT | An ingredient with variants can't be deleted. |
| recipes.author_id → users | RESTRICT | The API doesn't delete users. RESTRICT protects their recipes. |
| ratings.user_id → users | RESTRICT | The same reason. |

**Indexes:**
- primary keys on every `id`;
- unique `users.email` (used to log in);
- unique `ingredients.name`;
- unique `(ratings.recipe_id, ratings.user_id)`, which enforces business rule 1 and also serves lookups by recipe;
- unique `(recipe_ingredients.recipe_id, recipe_ingredients.position)`, and the same for `recipe_steps` and `recipe_step_ingredients` (by step);
- `recipe_ingredients.ingredient_id` and `recipe_step_ingredients.ingredient_id`, for the "is this ingredient in use?" check and the search by ingredient;
- `ingredients.parent_id`, for finding an ingredient's variants;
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

Every URL starts with `/api/v1`. "user" means any logged-in user. Reading is public; writing needs a login (a JWT in the `Authorization: Bearer …` header). Every endpoint can also answer 500. Catalog texts come in the language the `Accept-Language` header asks for, Hungarian (`hu`) or English (`en`, also the default); the response's `Content-Language` header says which. Error messages are always English.

| Method | URL | Description | Role | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/register` | Register and log in at once; sends the welcome email | public | 201 `AuthResponse` | 400, 409 (email taken) |
| POST | `/api/v1/auth/login` | Log in | public | 200 `AuthResponse` | 400, 401 |
| GET | `/api/v1/auth/me` | The logged-in user | user | 200 `UserDto` | 401 |
| GET | `/api/v1/recipes?search=&page=&pageSize=` | Search and list recipes, a page at a time (cached in Redis) | public | 200 `PagedResponse<RecipeSummaryDto>` | 400 |
| GET | `/api/v1/recipes/{id}` | One recipe with its lines and steps | public | 200 `RecipeDto` | 404 |
| GET | `/api/v1/catalog/recipes` | Every published recipe in full, unpaginated: the catalog the Cookta app mirrors | public | 200 `RecipeDto[]` | |
| POST | `/api/v1/recipes` | Share a recipe | user | 201 `RecipeDto` | 400, 401 |
| PATCH | `/api/v1/recipes/{id}` | Change a recipe (only the fields sent) | author or admin | 200 `RecipeDto` | 400, 401, 403, 404 |
| DELETE | `/api/v1/recipes/{id}` | Delete a recipe with its lines and ratings | author or admin | 204 | 401, 403, 404 |
| PUT | `/api/v1/recipes/{id}/publication` | Put a recipe into the app's catalog or take it out: `{ "isPublished": true }` | admin | 200 `RecipeDto` | 400, 401, 403, 404 |
| POST | `/api/v1/recipes/import` | Import a recipe from TheMealDB | user | 201 `RecipeDto` | 400, 401, 404 (no such meal), 502 (TheMealDB failed) |
| GET | `/api/v1/recipes/{id}/ratings` | A recipe's ratings | public | 200 `RatingDto[]` | 404 |
| PUT | `/api/v1/recipes/{id}/ratings/me` | Set my rating (`me` is the caller, from the token): creates it or replaces my earlier one | user | 200 `RatingDto` | 400, 401, 404 |
| DELETE | `/api/v1/ratings/{id}` | Remove a rating (moderation) | admin | 204 | 401, 403, 404 |
| GET | `/api/v1/ingredients?search=` | List or search the shared ingredients | public | 200 `IngredientDto[]` | 400 |
| POST | `/api/v1/ingredients` | Add a missing ingredient (users: name and category; admins: every field) | user | 201 `IngredientDto` | 400, 401, 403, 409 (name taken) |
| PATCH | `/api/v1/ingredients/{id}` | Curate an ingredient: rename, recategorise, translate, complete its unit and tags, make it a variant | admin | 200 `IngredientDto` | 400, 401, 403, 404, 409 (name taken, or the unit doesn't fit its recipes) |
| DELETE | `/api/v1/ingredients/{id}` | Delete an ingredient no recipe uses and no variant depends on | admin | 204 | 401, 403, 404, 409 (in use, or has variants) |

**Recipes are the main resource:** list, one item, create, update and delete, plus `register`, `login` and `me`.

**Importing from TheMealDB:** ingredients are matched by name (or created with the category `other`); measures like "200g" or "1 tsp" become an amount and a unit, and anything else becomes "to taste" with the original text in the line's note.

### Example request and response

```http
POST /api/v1/recipes
Authorization: Bearer eyJhbGciOiJIUzI1NiIs…
Content-Type: application/json

{
  "title": "Mushroom cream soup",
  "instructions": "Fry the onion, add the mushrooms, simmer, blend, finish with cream.",
  "servings": 4,
  "difficulty": "easy",
  "ingredients": [
    { "ingredientId": "8c1d…", "amount": 50, "unit": "dkg", "group": "Soup" },
    { "ingredientId": "77b0…", "group": "Soup" }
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
  "totalTimeMinutes": null,
  "difficulty": "easy",
  "imageUrl": null,
  "author": { "id": "a41c…", "displayName": "Tamás K." },
  "averageRating": null,
  "ratingCount": 0,
  "instructions": "Fry the onion, add the mushrooms, simmer, blend, finish with cream.",
  "ingredients": [
    { "ingredient": { "id": "8c1d…", "name": "Mushroom", "category": "vegetables" }, "amount": 50, "unit": "dkg", "note": null, "isOptional": false, "group": "Soup" },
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

## 8. After the course: the Cookta app's catalog

Sections 1–7 describe the prototype submitted for the course. Afterwards the backend became the Cookta app's catalog server, so the model above was extended with what the app's catalog needs: an ingredient's default unit, variants and tags, and a recipe's term, cuisines and steps. `GET /api/v1/catalog/recipes` lets the app load every recipe in one request. `npm run seed` loads the app's own catalog (213 ingredients, 10 recipes) with IDs derived from each item's slug, so a fresh database always gets the same IDs. The new fields are optional: ingredients users add and TheMealDB imports stay valid, and the app skips them until an admin completes them.

Only **published** recipes are in the catalog, so the app never shows a recipe no admin has approved. Recipes and their DTOs carry `isPublished`. Four business rules extend the list in section 1:

4. Only an admin can publish a recipe to the catalog or take it out (`PUT /api/v1/recipes/{id}/publication`). New recipes, whether shared by a user or imported from TheMealDB, start unpublished.
5. A published recipe stays in the catalog when it is changed, even by an author who isn't an admin. This is for the demo only: before the public release, such a change must need an admin's approval again, because until then an author can put unchecked text into every user's app.
6. An ingredient's unit can't move to another unit family, or be removed, while recipes hold amounts it can't convert: "5 cloves" would become "5 g". The same rule makes an import keep a measure that doesn't fit the ingredient as a note.
7. Users add an ingredient with a name and a category. Only admins set the rest, because an ingredient with a unit and a dietary class goes straight into the app's catalog, allergens included.

The seed publishes the catalog's own recipes, including ones a database already holds.

The catalog is also available in Hungarian. The seed holds a Hungarian translation of every English text, and the backend answers in the language the `Accept-Language` header asks for, falling back to English, so the app gets the language of the phone. Searches match names in either language, and the cached recipe lists are kept per language. Ingredient names are unique in every language.

Texts are edited in both languages side by side. An editor such as the admin page reads and writes with `Accept-Language: en`: the text fields are then the English texts, and `translations` holds the Hungarian ones, in responses and requests alike:

```json
{ "name": "Curd cheese", "translations": { "hu": { "name": "Túró" } } }
```

- A translation that isn't sent stays as it was; `null` removes it. Clearing a text clears it in every language.
- A client that reads Hungarian edits the Hungarian text it was shown: its `name` or `title` goes into the translation, if there is one, and never overwrites the English.
- `ingredients` and `steps` replace the whole list, so each item brings its own `translations`. If the stored list is translated, it can only be sent with `Accept-Language: en`; otherwise the answer is 400.

## Appendix: class diagram (recipes)

The recipe feature. The other features follow the same pattern, with one service each.

```mermaid
classDiagram
    class RecipeController {
        +list(req, res)
        +catalog(req, res)
        +get(req, res)
        +create(req, res)
        +update(req, res)
        +setPublished(req, res)
        +delete(req, res)
    }
    class RecipeCommandService {
        +create(request, user) RecipeDto
        +update(id, request, user) RecipeDto
        +setPublished(id, isPublished, user) RecipeDto
        +delete(id, user) void
        +importFromMealDb(mealDbId, user) RecipeDto
    }
    class RecipeQueryService {
        +list(query) PagedResponse~RecipeSummaryDto~
        +get(id) RecipeDto
        +catalog() List~RecipeDto~
    }
    class Recipe {
        -lines: List~RecipeIngredient~
        -isPublished: boolean
        +create(…)$ Recipe
        +update(changes, now) void
        +canBeChangedBy(user) boolean
        +canBePublishedBy(user) boolean
        +setPublished(isPublished) void
    }
    class RecipeIngredient
    class RecipeStep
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
        +findCatalog() List~RecipeDetails~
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
    Recipe "1" *-- "0..*" RecipeStep
    TypeOrmRecipeRepository ..|> RecipeRepository
    TypeOrmRecipeReadRepository ..|> RecipeReadRepository
    RedisCache ..|> RecipeCache
    MealDbClient ..|> RecipeImportSource
```
