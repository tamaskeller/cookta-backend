import { DomainError } from "../errors/DomainError";
import type { Translations } from "../shared/Language";
import type { Role } from "../users/Role";
import { distinct, type Cuisine } from "../ingredients/Tags";
import type { Difficulty } from "./Difficulty";
import type { RecipeIngredient } from "./RecipeIngredient";
import type { RecipeStep, StepIngredient } from "./RecipeStep";
import type { Term } from "./Term";

/** Everything about a recipe that its author can change. */
export interface RecipeContent {
  title: string;
  /** The method as one text. A recipe has instructions, steps, or both. */
  instructions: string | null;
  description: string | null;
  servings: number | null;
  totalTimeMinutes: number | null;
  difficulty: Difficulty | null;
  term: Term | null;
  cuisines: Cuisine[];
  imageUrl: string | null;
  /** In the order the author entered them; the order is the lines' position. */
  lines: RecipeIngredient[];
  /** The method step by step, in order. */
  steps: RecipeStep[];
  /** The title, description and instructions in other languages. */
  translations?: Translations<"title" | "description" | "instructions">;
}

/**
 * The aggregate root: a recipe, its ingredient lines and its steps change together, only
 * through this class, which guards their rules.
 *
 * A published recipe is part of the catalog the Cookta app mirrors. Only admins publish, so the
 * catalog holds only recipes someone has checked.
 */
export class Recipe {
  private constructor(
    readonly id: string,
    readonly authorId: string,
    private _content: RecipeContent,
    private _isPublished: boolean,
    readonly createdAt: Date,
    private _updatedAt: Date,
  ) {}

  /** A new, unpublished recipe; throws a DomainError if a rule is broken. */
  static create(params: { id: string; authorId: string; content: RecipeContent; now: Date }): Recipe {
    const content = Recipe.validated(params.content);
    return new Recipe(params.id, params.authorId, content, false, params.now, params.now);
  }

  /** A recipe loaded from storage, which only ever holds valid recipes. */
  static restore(params: {
    id: string;
    authorId: string;
    content: RecipeContent;
    isPublished: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): Recipe {
    return new Recipe(params.id, params.authorId, params.content, params.isPublished, params.createdAt, params.updatedAt);
  }

  get content(): Readonly<RecipeContent> {
    return this._content;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get isPublished(): boolean {
    return this._isPublished;
  }

  /**
   * Changes only the given fields. A given `lines` or `steps` list replaces all of them.
   * Business rule 5: a change by anyone but an admin takes the recipe out of the catalog until an
   * admin publishes it again, so the catalog never shows changes nobody has checked.
   */
  update(changes: Partial<RecipeContent>, now: Date, editor: { role: Role }): void {
    this._content = Recipe.validated({ ...this._content, ...changes });
    this._updatedAt = now;
    if (editor.role !== "admin") this._isPublished = false;
  }

  /** Business rule 4: only an admin can publish a recipe to the catalog or take it out. */
  canBePublishedBy(user: { role: Role }): boolean {
    return user.role === "admin";
  }

  /** Puts the recipe into the catalog or takes it out. Who may do it is `canBePublishedBy`. */
  setPublished(isPublished: boolean): void {
    this._isPublished = isPublished;
  }

  /** Business rule 2: only the author or an admin can change or delete a recipe. */
  canBeChangedBy(user: { id: string; role: Role }): boolean {
    return user.role === "admin" || user.id === this.authorId;
  }

  private static validated(content: RecipeContent): RecipeContent {
    const title = content.title.trim();
    const instructions = content.instructions?.trim() || null;
    if (title.length === 0) throw new DomainError("A recipe needs a title.");
    if (instructions === null && content.steps.length === 0) {
      throw new DomainError("A recipe needs instructions or at least one step.");
    }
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
      Recipe.validateAmount(line);
      const key = `${group ?? ""}|${line.ingredientId}`;
      if (seen.has(key)) throw new DomainError("An ingredient can appear only once per group.");
      seen.add(key);
      return { ...line, group, note };
    });

    const lineIngredients = new Set(lines.map((line) => line.ingredientId));
    const steps = content.steps.map((step) => {
      const description = step.description.trim();
      if (description.length === 0) throw new DomainError("A step needs a description.");
      for (const seconds of [step.activeSeconds, step.waitingSeconds]) {
        if (seconds !== null && (!Number.isInteger(seconds) || seconds <= 0)) {
          throw new DomainError("A step's time must be a positive whole number of seconds.");
        }
      }
      for (const ingredient of step.ingredients) {
        if (!lineIngredients.has(ingredient.ingredientId)) {
          throw new DomainError("A step can only use ingredients from the recipe's list.");
        }
        Recipe.validateAmount(ingredient);
      }
      return { ...step, description, tips: step.tips?.trim() || null };
    });

    return {
      ...content,
      title,
      instructions,
      description: content.description?.trim() || null,
      imageUrl: content.imageUrl?.trim() || null,
      cuisines: distinct(content.cuisines),
      lines,
      steps,
    };
  }

  /** An amount is positive and has a unit; no amount ("to taste") has no unit either. */
  private static validateAmount(item: Pick<StepIngredient, "amount" | "unit">): void {
    if (item.amount !== null && !(Number.isFinite(item.amount) && item.amount > 0)) {
      throw new DomainError("An amount must be a positive number.");
    }
    if (item.amount !== null && item.unit === null) throw new DomainError("An amount needs a unit.");
    if (item.amount === null && item.unit !== null) throw new DomainError("A unit needs an amount.");
  }
}
