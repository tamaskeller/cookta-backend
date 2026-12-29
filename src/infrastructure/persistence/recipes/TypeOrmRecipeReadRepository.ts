import type { DataSource, EntityManager } from "typeorm";
import type {
  Page,
  RecipeDetails,
  RecipeReadRepository,
  RecipeSummary,
} from "../../../application/recipes/RecipeReadRepository";
import type { Translations } from "../../../domain/shared/Language";
import { escapeLike } from "../sql";

// The query side reads with SQL shaped for the responses: one query joins the author and
// the average rating, instead of loading aggregates and computing in code.

const SUMMARY_COLUMNS = `
  r.id, r.title, r.description, r.servings, r.total_time_minutes, r.difficulty, r.image_url, r.is_published,
  r.instructions, r.term, r.cuisines, r.translations, r.created_at, r.updated_at,
  u.id AS author_id, u.display_name AS author_name,
  AVG(rt.stars)::float AS average_rating, COUNT(rt.id)::int AS rating_count`;

const FROM = `
  FROM recipes r
  JOIN users u ON u.id = r.author_id
  LEFT JOIN ratings rt ON rt.recipe_id = r.id`;

// A title or ingredient name in any language.
const MATCHES_SEARCH = `
  ($1::text IS NULL OR r.title ILIKE $1
   OR EXISTS (SELECT 1 FROM jsonb_each(r.translations) t WHERE t.value->>'title' ILIKE $1)
   OR EXISTS (
    SELECT 1 FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
    WHERE ri.recipe_id = r.id AND (i.name ILIKE $1
      OR EXISTS (SELECT 1 FROM jsonb_each(i.translations) t WHERE t.value->>'name' ILIKE $1))))`;

const INGREDIENT_COLUMNS = `
  i.id, i.name, i.category, i.unit AS ingredient_unit, i.parent_id, i.cuisines, i.dietary_class, i.allergens,
  i.translations AS ingredient_translations`;

type Line = RecipeDetails["lines"][number];
type Step = RecipeDetails["steps"][number];

interface LineRow {
  recipe_id: string;
  amount: number | null;
  unit: Line["unit"];
  note: string | null;
  is_optional: boolean;
  group_name: string | null;
  id: string;
  name: string;
  category: Line["ingredient"]["category"];
  ingredient_unit: Line["ingredient"]["unit"];
  parent_id: string | null;
  cuisines: Line["ingredient"]["cuisines"];
  dietary_class: Line["ingredient"]["dietaryClass"];
  allergens: Line["ingredient"]["allergens"];
  ingredient_translations: Line["ingredient"]["translations"];
  line_translations: Line["translations"];
}

interface StepRow {
  id: string;
  recipe_id: string;
  description: string;
  tips: string | null;
  active_seconds: number | null;
  waiting_seconds: number | null;
  translations: Translations<"description" | "tips">;
}

interface StepIngredientRow {
  step_id: string;
  ingredient_id: string;
  amount: number | null;
  unit: Step["ingredients"][number]["unit"];
}

interface SummaryRow {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  total_time_minutes: number | null;
  difficulty: RecipeSummary["difficulty"];
  image_url: string | null;
  is_published: boolean;
  instructions: string | null;
  term: RecipeDetails["term"];
  cuisines: RecipeDetails["cuisines"];
  translations: RecipeSummary["translations"];
  created_at: Date;
  updated_at: Date;
  author_id: string;
  author_name: string;
  average_rating: number | null;
  rating_count: number;
}

export class TypeOrmRecipeReadRepository implements RecipeReadRepository {
  constructor(private readonly dataSource: DataSource) {}

  async search(query: { search: string | null; page: number; pageSize: number }): Promise<Page<RecipeSummary>> {
    const pattern = query.search === null ? null : `%${escapeLike(query.search)}%`;
    const rows: SummaryRow[] = await this.dataSource.query(
      `SELECT ${SUMMARY_COLUMNS} ${FROM} WHERE ${MATCHES_SEARCH}
       GROUP BY r.id, u.id ORDER BY r.created_at DESC LIMIT $2 OFFSET $3`,
      [pattern, query.pageSize, (query.page - 1) * query.pageSize],
    );
    const [{ total }] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM recipes r WHERE ${MATCHES_SEARCH}`,
      [pattern],
    );
    return { items: rows.map(toSummary), totalItems: total };
  }

  async findDetails(id: string): Promise<RecipeDetails | null> {
    const [details] = await this.details([id]);
    return details ?? null;
  }

  async findCatalog(): Promise<RecipeDetails[]> {
    return this.details(null, true);
  }

  /**
   * Full recipes: one query each for the recipes, their lines, steps and step ingredients,
   * put together in memory. `ids` null means every recipe; `publishedOnly` keeps the catalog's.
   * REPEATABLE READ makes the four queries see the same moment: a recipe saved in between
   * replaces its lines and steps, which would otherwise come back half old, half new.
   */
  private details(ids: string[] | null, publishedOnly = false): Promise<RecipeDetails[]> {
    return this.dataSource.transaction("REPEATABLE READ", (manager) => this.readDetails(manager, ids, publishedOnly));
  }

  private async readDetails(manager: EntityManager, ids: string[] | null, publishedOnly: boolean): Promise<RecipeDetails[]> {
    const rows: SummaryRow[] = await manager.query(
      `SELECT ${SUMMARY_COLUMNS} ${FROM} WHERE ($1::uuid[] IS NULL OR r.id = ANY($1)) AND (NOT $2 OR r.is_published)
       GROUP BY r.id, u.id ORDER BY r.created_at DESC, r.title`,
      [ids, publishedOnly],
    );
    if (rows.length === 0) return [];
    const recipeIds = rows.map((row) => row.id);

    const lines: LineRow[] = await manager.query(
      `SELECT ri.recipe_id, ri.amount, ri.unit, ri.note, ri.is_optional, ri.group_name,
              ri.translations AS line_translations, ${INGREDIENT_COLUMNS}
       FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
       WHERE ri.recipe_id = ANY($1) ORDER BY ri.recipe_id, ri.position`,
      [recipeIds],
    );
    const steps: StepRow[] = await manager.query(
      `SELECT s.id, s.recipe_id, s.description, s.tips, s.active_seconds, s.waiting_seconds, s.translations
       FROM recipe_steps s WHERE s.recipe_id = ANY($1) ORDER BY s.recipe_id, s.position`,
      [recipeIds],
    );
    const stepIngredients: StepIngredientRow[] = await manager.query(
      `SELECT si.step_id, si.ingredient_id, si.amount, si.unit
       FROM recipe_step_ingredients si JOIN recipe_steps s ON s.id = si.step_id
       WHERE s.recipe_id = ANY($1) ORDER BY si.step_id, si.position`,
      [recipeIds],
    );

    return rows.map((row) => ({
      ...toSummary(row),
      instructions: row.instructions,
      term: row.term,
      cuisines: row.cuisines,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lines: lines
        .filter((line) => line.recipe_id === row.id)
        .map((line) => ({
          ingredient: {
            id: line.id,
            name: line.name,
            category: line.category,
            unit: line.ingredient_unit,
            parentId: line.parent_id,
            cuisines: line.cuisines,
            dietaryClass: line.dietary_class,
            allergens: line.allergens,
            translations: line.ingredient_translations,
          },
          amount: line.amount,
          unit: line.unit,
          note: line.note,
          isOptional: line.is_optional,
          group: line.group_name,
          translations: line.line_translations,
        })),
      steps: steps
        .filter((step) => step.recipe_id === row.id)
        .map((step) => ({
          id: step.id,
          description: step.description,
          tips: step.tips,
          activeSeconds: step.active_seconds,
          waitingSeconds: step.waiting_seconds,
          ingredients: stepIngredients
            .filter((ingredient) => ingredient.step_id === step.id)
            .map((ingredient) => ({ ingredientId: ingredient.ingredient_id, amount: ingredient.amount, unit: ingredient.unit })),
          translations: step.translations,
        })),
    }));
  }
}

function toSummary(row: SummaryRow): RecipeSummary {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    servings: row.servings,
    totalTimeMinutes: row.total_time_minutes,
    difficulty: row.difficulty,
    imageUrl: row.image_url,
    isPublished: row.is_published,
    author: { id: row.author_id, displayName: row.author_name },
    averageRating: row.average_rating,
    ratingCount: row.rating_count,
    translations: row.translations,
  };
}
