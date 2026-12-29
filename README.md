# Cookta backend

The recipe-sharing backend of the Cookta cooking app: a REST API built with Express and TypeScript, using PostgreSQL (TypeORM) and Redis. Users share and rate recipes, add ingredients to a shared list and import recipes from TheMealDB. Admins moderate the content.

The design document is in [`docs/`](docs/), as two PDFs with the same content:
- `design-vN.pdf`: the compact version, sized to the course's 6–8 pages;
- the `-extended` PDF next to it: the same text in a roomier layout (larger type, a contents list, landscape diagrams), for easier reading.

## Requirements

- Node.js 22.13 or newer (on Node 24: 24.11 or newer), the range TypeORM supports
- Docker, with Docker Compose

## Getting started

1. Install the dependencies:
   ```sh
   npm install
   ```
2. Create your `.env` from the template:
   ```sh
   cp .env.example .env
   ```
   For local development, these values work with `docker-compose.yml` (pick your own `JWT_SECRET`):
   ```
   PORT=3000
   NODE_ENV=development
   CORS_ORIGIN=http://localhost:3000
   LOG_LEVEL=info
   DB_HOST=localhost
   DB_PORT=5433
   DB_USER=cookta
   DB_PASSWORD=cookta
   DB_NAME=cookta
   REDIS_URL=redis://localhost:6379
   JWT_SECRET=replace-with-a-long-random-string
   JWT_EXPIRES_IN=1h
   SMTP_HOST=
   SMTP_PORT=
   SMTP_USER=
   SMTP_PASS=
   MAIL_FROM=Cookta <no-reply@cookta.test>
   MEALDB_BASE_URL=https://www.themealdb.com/api/json/v1/1
   ```
3. Start PostgreSQL and Redis:
   ```sh
   docker compose up -d
   ```
4. Create the tables and the test data (the test users and the Cookta app's catalog):
   ```sh
   npm run seed
   ```
5. Start the API:
   ```sh
   npm run dev
   ```
   It listens on http://localhost:3000/api/v1, for example http://localhost:3000/api/v1/recipes.

### The catalog for the Cookta app

`npm run seed` loads the app's catalog from `seed/ingredients.json` and `seed/recipes.json`
(213 ingredients, 10 recipes, copied from the app's mock server). Each item's ID is derived from
its slug in the files, so a fresh database always gets the same IDs. The app reads the catalog
from `GET /api/v1/ingredients` and `GET /api/v1/catalog/recipes`.

Only **published** recipes are in the catalog. New recipes (shared by users or imported from
TheMealDB) start unpublished; an admin publishes one with `PUT /api/v1/recipes/{id}/publication`
and `{ "isPublished": true }`. A published recipe stays in the catalog when its author changes it;
before the public release, such a change must need an admin's approval again. The seed publishes
the catalog's own recipes. A database seeded before publishing existed has every recipe
unpublished, so run `npm run seed` once more: it publishes the catalog's recipes and changes
nothing else.

The catalog comes in English or Hungarian: send `Accept-Language: hu` for Hungarian. Anything
else, or no header, gets English. The Hungarian texts are in the seed files, next to the English
ones (`"translations": { "hu": { … } }`). The API takes and returns them in the same shape, so both
languages can be edited together; section 8 of the design has the rules.

Seeding skips items that already exist, so after the seed files change, or if the database
still holds older test data (seeding then stops with a message), reset it with
`docker compose down -v`, then `docker compose up -d` and `npm run seed` again.

## Test users

| Role | Email | Password |
|---|---|---|
| admin | `admin@cookta.test` | `Admin1234!` |
| user | `user@cookta.test` | `User1234!` |

New users can also register through `POST /api/v1/auth/register`. Registered users always get the `user` role.

## Trying it out with Postman

Import [`cookta-backend.postman_collection.json`](cookta-backend.postman_collection.json) and run it top to bottom, or run it all with Postman's collection runner:
- the login requests store the tokens;
- the create requests store the IDs the later requests use;
- every request checks its status code.

## Tests

`npm test` runs the unit tests with Node's built-in test runner. They cover:
- the Recipe aggregate's rules;
- ratings and ingredients;
- the TheMealDB measure parser;
- the recipe services, including the cache-aside logic;
- registration and login.

The services get in-memory fakes through their constructors, so no database, Redis or network is needed.

The Postman collection doubles as an end-to-end test of the running API. To run it from the terminal, use Newman (downloaded on first use):
```sh
npx newman run cookta-backend.postman_collection.json
```

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Starts the API with automatic restarts on file changes |
| `npm run build` | Compiles the TypeScript into `dist/` |
| `npm start` | Builds, then runs the compiled API |
| `npm run seed` | Adds the test users and the app's catalog; running it again changes nothing |
| `npm test` | Runs the unit tests (no database needed) |

## Good to know

- **Ports.** PostgreSQL is mapped to port **5433** on the host, so it never clashes with a locally installed PostgreSQL on 5432.
- **The database schema** is created from the TypeORM entities (`synchronize: true`). That's fine for development, but **production would need migrations** instead, so schema changes are versioned and can't silently drop data.
- **Emails** (the welcome email on registration) go to Ethereal, a test SMTP service, when `SMTP_USER` is empty. Nothing is delivered: the log shows a link to view each email.
- **Redis** caches the recipe list for 60 seconds. If Redis is down, the API keeps working without the cache.
- **Secrets** live only in `.env`, which is never committed. The logs never contain passwords or tokens.

## Project structure

The code follows the five layers of the design. The domain doesn't depend on Express or TypeORM.

```
src/
├── api/              controllers, routes, Joi schemas, middleware
├── application/      services (use cases), DTOs, mappers, interfaces for outside services
├── domain/           entities, business rules, repository interfaces
├── communication/    email (Nodemailer + Handlebars) and TheMealDB
├── infrastructure/   TypeORM, Redis, bcrypt, JWT, configuration, logging
├── container.ts      wires the implementations into the services (dependency injection)
├── server.ts         starts the API
├── seed.ts           test data
└── seedCatalog.ts    loads the app's catalog from seed/*.json
seed/                 the app's catalog: ingredients and recipes
```
