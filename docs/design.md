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

### CQRS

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
