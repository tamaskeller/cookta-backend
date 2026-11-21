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
| **Recipe** | id, author (User), title, description, instructions, servings, totalTimeMinutes, difficulty (`easy`, `medium` or `hard`), imageUrl (optional), createdAt, updatedAt |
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

### Creating a resource (sequence)

### DTOs and mappers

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
