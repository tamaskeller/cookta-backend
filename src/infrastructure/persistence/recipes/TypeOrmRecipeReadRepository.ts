import type { DataSource } from "typeorm";
import type {
  Page,
  RecipeDetails,
  RecipeReadRepository,
  RecipeSummary,
} from "../../../application/recipes/RecipeReadRepository";
import { escapeLike } from "../sql";

// The query side reads with SQL shaped for the responses: one query joins the author and
// the average rating, instead of loading aggregates and computing in code.

const SUMMARY_COLUMNS = `
  r.id, r.title, r.description, r.servings, r.total_time_minutes, r.difficulty, r.image_url,
  r.instructions, r.created_at, r.updated_at,
  u.id AS author_id, u.display_name AS author_name,
  AVG(rt.stars)::float AS average_rating, COUNT(rt.id)::int AS rating_count`;

const FROM = `
  FROM recipes r
  JOIN users u ON u.id = r.author_id
  LEFT JOIN ratings rt ON rt.recipe_id = r.id`;

const MATCHES_SEARCH = `
  ($1::text IS NULL OR r.title ILIKE $1 OR EXISTS (
    SELECT 1 FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
    WHERE ri.recipe_id = r.id AND i.name ILIKE $1))`;

interface SummaryRow {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  total_time_minutes: number | null;
  difficulty: RecipeSummary["difficulty"];
  image_url: string | null;
  instructions: string;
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
    const [row]: SummaryRow[] = await this.dataSource.query(
      `SELECT ${SUMMARY_COLUMNS} ${FROM} WHERE r.id = $1 GROUP BY r.id, u.id`,
      [id],
    );
    if (!row) return null;
    const lines = await this.dataSource.query(
      `SELECT ri.amount, ri.unit, ri.note, ri.is_optional, ri.group_name, i.id, i.name, i.category
       FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
       WHERE ri.recipe_id = $1 ORDER BY ri.position`,
      [id],
    );
    return {
      ...toSummary(row),
      instructions: row.instructions,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lines: lines.map((line: Record<string, never>) => ({
        ingredient: { id: line.id, name: line.name, category: line.category },
        amount: line.amount,
        unit: line.unit,
        note: line.note,
        isOptional: line.is_optional,
        group: line.group_name,
      })),
    };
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
    author: { id: row.author_id, displayName: row.author_name },
    averageRating: row.average_rating,
    ratingCount: row.rating_count,
  };
}
