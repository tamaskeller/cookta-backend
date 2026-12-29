import { randomUUID } from "node:crypto";
import { SOURCE_LANGUAGE, type Language, type Translations } from "../../domain/shared/Language";
import { Ingredient } from "../../domain/ingredients/Ingredient";
import type { IngredientRepository } from "../../domain/ingredients/IngredientRepository";
import { DomainError } from "../../domain/errors/DomainError";
import { Recipe, type RecipeContent } from "../../domain/recipes/Recipe";
import type { RecipeRepository } from "../../domain/recipes/RecipeRepository";
import { areCompatible, type Unit } from "../../domain/recipes/Unit";
import type { AuthUser } from "../auth/AuthUser";
import type { RecipeImportSource } from "../shared/RecipeImportSource";
import { editTexts } from "../shared/editTexts";
import { ForbiddenError, NotFoundError } from "../shared/errors";
import type { CreateRecipeRequest, RecipeDto, UpdateRecipeRequest } from "./dto";
import { parseMeasure } from "./measureParser";
import type { RecipeCache } from "./RecipeCache";
import { RecipeMapper } from "./RecipeMapper";
import type { RecipeReadRepository } from "./RecipeReadRepository";

/** The command side for recipes: every change goes through the Recipe aggregate. */
export class RecipeCommandService {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly ingredients: IngredientRepository,
    private readonly reads: RecipeReadRepository,
    private readonly cache: RecipeCache,
    private readonly importSource: RecipeImportSource,
  ) {}

  /** Answers with the stored recipe, in `language` (like every method that returns a recipe). */
  async create(request: CreateRecipeRequest, user: AuthUser, language: Language = SOURCE_LANGUAGE): Promise<RecipeDto> {
    const recipe = Recipe.create({
      id: randomUUID(),
      authorId: user.id,
      content: RecipeMapper.toContent(request),
      now: new Date(),
    });
    await this.requireIngredients(recipe.content);
    return this.store(recipe, language);
  }

  /** Changes the fields sent. Which language a text belongs to is decided by `editTexts`. */
  async update(
    id: string,
    request: UpdateRecipeRequest,
    user: AuthUser,
    language: Language = SOURCE_LANGUAGE,
  ): Promise<RecipeDto> {
    const recipe = await this.requireChangeable(id, user);
    const { ingredients, steps, title, description, instructions, translations, ...fields } = request;
    const { content } = recipe;
    const edited = editTexts({ texts: { title, description, instructions }, translations }, content.translations, language);
    const { title: newTitle, ...otherTexts } = edited.source;
    const changes: Partial<RecipeContent> = { ...fields, ...otherTexts, translations: edited.translations };
    if (newTitle) changes.title = newTitle;
    if (ingredients !== undefined) {
      requireUntranslated("ingredients", content.lines, language);
      changes.lines = RecipeMapper.toLines(ingredients);
    }
    if (steps !== undefined) {
      requireUntranslated("steps", content.steps, language);
      changes.steps = RecipeMapper.toSteps(steps);
    }
    recipe.update(changes, new Date());
    if (ingredients !== undefined || steps !== undefined) await this.requireIngredients(recipe.content);
    return this.store(recipe, language);
  }

  /** Puts a recipe into the Cookta app's catalog or takes it out (admins only, business rule 4). */
  async setPublished(id: string, isPublished: boolean, user: AuthUser, language: Language = SOURCE_LANGUAGE): Promise<RecipeDto> {
    const recipe = await this.recipes.findById(id);
    if (!recipe) throw new NotFoundError("Recipe not found.");
    if (!recipe.canBePublishedBy(user)) throw new ForbiddenError("Only admins can publish recipes.");
    recipe.setPublished(isPublished);
    return this.store(recipe, language);
  }

  async delete(id: string, user: AuthUser): Promise<void> {
    await this.requireChangeable(id, user);
    await this.recipes.delete(id);
    await this.cache.invalidateLists();
  }

  /**
   * Imports a TheMealDB meal as the user's recipe. Ingredients are matched by name, ignoring
   * case, or created with the category "other"; measures like "200g" become an amount and a
   * unit. Anything else, or a unit from another family than the ingredient's, becomes "to taste"
   * with the original text in the note.
   */
  async importFromMealDb(mealDbId: string, user: AuthUser, language: Language = SOURCE_LANGUAGE): Promise<RecipeDto> {
    const meal = await this.importSource.findMeal(mealDbId);
    if (!meal) throw new NotFoundError(`TheMealDB has no meal with the ID ${mealDbId}.`);

    const lines: RecipeContent["lines"] = [];
    const used = new Set<string>();
    for (const { name, measure } of meal.ingredients) {
      const ingredient = await this.findOrCreateIngredient(name);
      if (used.has(ingredient.id)) continue; // TheMealDB sometimes lists an ingredient twice
      used.add(ingredient.id);
      const measured = parseMeasure(measure);
      const fits = measured && (ingredient.unit === null || areCompatible(measured.unit, ingredient.unit));
      const parsed = fits ? measured : null;
      lines.push({
        ingredientId: ingredient.id,
        amount: parsed?.amount ?? null,
        unit: parsed?.unit ?? null,
        note: parsed ? null : measure.trim() || null,
        isOptional: false,
        group: null,
      });
    }

    const recipe = Recipe.create({
      id: randomUUID(),
      authorId: user.id,
      now: new Date(),
      content: {
        title: meal.title,
        instructions: meal.instructions || "No instructions were provided.",
        description: [meal.category, meal.area].filter(Boolean).join(", ") || null,
        servings: null,
        totalTimeMinutes: null,
        difficulty: null,
        term: null,
        cuisines: [],
        imageUrl: meal.imageUrl,
        lines,
        steps: [],
      },
    });
    return this.store(recipe, language);
  }

  private async store(recipe: Recipe, language: Language): Promise<RecipeDto> {
    await this.recipes.save(recipe);
    await this.cache.invalidateLists();
    const details = await this.reads.findDetails(recipe.id);
    if (!details) throw new NotFoundError("Recipe not found.");
    return RecipeMapper.toDto(details, language);
  }

  private async requireChangeable(id: string, user: AuthUser): Promise<Recipe> {
    const recipe = await this.recipes.findById(id);
    if (!recipe) throw new NotFoundError("Recipe not found.");
    if (!recipe.canBeChangedBy(user)) throw new ForbiddenError("Only the recipe's author or an admin can change it.");
    return recipe;
  }

  /**
   * The lines' ingredients exist (the steps can only use those), and every unit fits its
   * ingredient's unit family: no grams of eggs if eggs are counted in pieces.
   */
  private async requireIngredients(content: Readonly<RecipeContent>): Promise<void> {
    const ids = [...new Set(content.lines.map((line) => line.ingredientId))];
    const found = new Map((await this.ingredients.findByIds(ids)).map((ingredient) => [ingredient.id, ingredient]));
    if (found.size !== ids.length) throw new DomainError("A recipe line refers to an unknown ingredient.");

    const measured: { ingredientId: string; unit: Unit | null }[] = [
      ...content.lines,
      ...content.steps.flatMap((step) => step.ingredients),
    ];
    for (const { ingredientId, unit } of measured) {
      const ingredient = found.get(ingredientId)!;
      if (unit !== null && ingredient.unit !== null && !areCompatible(unit, ingredient.unit)) {
        throw new DomainError(`"${unit}" doesn't fit ${ingredient.name}, which is measured in "${ingredient.unit}".`);
      }
    }
  }

  private async findOrCreateIngredient(name: string): Promise<Ingredient> {
    const existing = await this.ingredients.findByName(name);
    if (existing) return existing;
    const ingredient = Ingredient.create({ id: randomUUID(), name, category: "other" });
    await this.ingredients.save(ingredient);
    return ingredient;
  }
}

/**
 * A sent list replaces all lines or steps, so its texts can't be matched to the ones shown. From
 * a client reading in another language they would replace the English with, say, Hungarian.
 */
function requireUntranslated(
  field: string,
  current: readonly { translations?: Translations<string> }[],
  language: Language,
): void {
  if (language === SOURCE_LANGUAGE) return;
  if (current.some((item) => Object.keys(item.translations?.[language] ?? {}).length > 0)) {
    throw new DomainError(
      `This recipe's ${field} are translated. Send them in English with "Accept-Language: ${SOURCE_LANGUAGE}", and the other languages in "translations".`,
    );
  }
}
