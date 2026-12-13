import { DomainError } from "../errors/DomainError";
import type { Role } from "../users/Role";
import type { Difficulty } from "./Difficulty";
import type { RecipeIngredient } from "./RecipeIngredient";

/** Everything about a recipe that its author can change. */
export interface RecipeContent {
  title: string;
  instructions: string;
  description: string | null;
  servings: number | null;
  totalTimeMinutes: number | null;
  difficulty: Difficulty | null;
  imageUrl: string | null;
  /** In the order the author entered them; the order is the lines' position. */
  lines: RecipeIngredient[];
}

/**
 * The aggregate root: a recipe and its ingredient lines change together, only through
 * this class, which guards their rules.
 */
export class Recipe {
  private constructor(
    readonly id: string,
    readonly authorId: string,
    private _content: RecipeContent,
    readonly createdAt: Date,
    private _updatedAt: Date,
  ) {}

  /** A new recipe; throws a DomainError if a rule is broken. */
  static create(params: { id: string; authorId: string; content: RecipeContent; now: Date }): Recipe {
    const content = Recipe.validated(params.content);
    return new Recipe(params.id, params.authorId, content, params.now, params.now);
  }

  /** A recipe loaded from storage, which only ever holds valid recipes. */
  static restore(params: {
    id: string;
    authorId: string;
    content: RecipeContent;
    createdAt: Date;
    updatedAt: Date;
  }): Recipe {
    return new Recipe(params.id, params.authorId, params.content, params.createdAt, params.updatedAt);
  }

  get content(): Readonly<RecipeContent> {
    return this._content;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  /** Changes only the given fields. A given `lines` list replaces all lines. */
  update(changes: Partial<RecipeContent>, now: Date): void {
    this._content = Recipe.validated({ ...this._content, ...changes });
    this._updatedAt = now;
  }

  /** Business rule 2: only the author or an admin can change or delete a recipe. */
  canBeChangedBy(user: { id: string; role: Role }): boolean {
    return user.role === "admin" || user.id === this.authorId;
  }

  private static validated(content: RecipeContent): RecipeContent {
    const title = content.title.trim();
    const instructions = content.instructions.trim();
    if (title.length === 0) throw new DomainError("A recipe needs a title.");
    if (instructions.length === 0) throw new DomainError("A recipe needs instructions.");
    for (const [name, value] of [["servings", content.servings], ["totalTimeMinutes", content.totalTimeMinutes]] as const) {
      if (value !== null && (!Number.isInteger(value) || value <= 0)) {
        throw new DomainError(`"${name}" must be a positive whole number.`);
      }
    }
    if (content.lines.length === 0) throw new DomainError("A recipe needs at least one ingredient line.");

    const seen = new Set<string>();
    const lines = content.lines.map((line) => {
      const group = line.group?.trim() || null;
      const note = line.note?.trim() || null;
      if (line.amount !== null && !(Number.isFinite(line.amount) && line.amount > 0)) {
        throw new DomainError("An amount must be a positive number.");
      }
      if (line.amount !== null && line.unit === null) throw new DomainError("An amount needs a unit.");
      if (line.amount === null && line.unit !== null) throw new DomainError("A unit needs an amount.");
      const key = `${group ?? ""}|${line.ingredientId}`;
      if (seen.has(key)) throw new DomainError("An ingredient can appear only once per group.");
      seen.add(key);
      return { ...line, group, note };
    });

    return {
      ...content,
      title,
      instructions,
      description: content.description?.trim() || null,
      imageUrl: content.imageUrl?.trim() || null,
      lines,
    };
  }
}
