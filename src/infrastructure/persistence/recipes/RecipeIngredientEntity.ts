import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import type { Translations } from "../../../domain/shared/Language";
import { UNITS, type Unit } from "../../../domain/recipes/Unit";
import { IngredientEntity } from "../ingredients/IngredientEntity";
import { RecipeEntity } from "./RecipeEntity";

@Entity("recipe_ingredients")
@Unique(["recipeId", "position"])
@Check(`"amount" IS NULL OR "amount" > 0`)
export class RecipeIngredientEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ name: "recipe_id", type: "uuid" })
  recipeId!: string;

  @ManyToOne(() => RecipeEntity, (recipe) => recipe.lines, { onDelete: "CASCADE" })
  @JoinColumn({ name: "recipe_id" })
  recipe?: RecipeEntity;

  @Index()
  @Column({ name: "ingredient_id", type: "uuid" })
  ingredientId!: string;

  @ManyToOne(() => IngredientEntity, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "ingredient_id" })
  ingredient?: IngredientEntity;

  @Column({ type: "integer" })
  position!: number;

  @Column({ type: "double precision", nullable: true })
  amount!: number | null;

  @Column({ type: "enum", enum: [...UNITS], enumName: "measurement_unit", nullable: true })
  unit!: Unit | null;

  @Column({ type: "varchar", length: 200, nullable: true })
  note!: string | null;

  @Column({ name: "is_optional", type: "boolean", default: false })
  isOptional!: boolean;

  @Column({ name: "group_name", type: "varchar", length: 100, nullable: true })
  groupName!: string | null;

  /** Translated text fields, for example `{ "hu": { "note": "…" } }`. */
  @Column({ type: "jsonb", default: () => "'{}'" })
  translations!: Translations<"note" | "group">;
}
