import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import { INGREDIENT_CATEGORIES, type IngredientCategory } from "../../../domain/ingredients/IngredientCategory";
import { DIETARY_CLASSES, type Allergen, type Cuisine, type DietaryClass } from "../../../domain/ingredients/Tags";
import { UNITS, type Unit } from "../../../domain/recipes/Unit";
import type { Translations } from "../../../domain/shared/Language";

@Entity("ingredients")
export class IngredientEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100, unique: true })
  name!: string;

  @Column({ type: "enum", enum: [...INGREDIENT_CATEGORIES], enumName: "ingredient_category", default: "other" })
  category!: IngredientCategory;

  /** The default unit. Shares the enum type with the recipe lines' unit. */
  @Column({ type: "enum", enum: [...UNITS], enumName: "measurement_unit", nullable: true })
  unit!: Unit | null;

  @Index()
  @Column({ name: "parent_id", type: "uuid", nullable: true })
  parentId!: string | null;

  @ManyToOne(() => IngredientEntity, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "parent_id" })
  parent?: IngredientEntity;

  @Column({ type: "text", array: true, default: () => "'{}'" })
  cuisines!: Cuisine[];

  @Column({ name: "dietary_class", type: "enum", enum: [...DIETARY_CLASSES], enumName: "dietary_class", nullable: true })
  dietaryClass!: DietaryClass | null;

  @Column({ type: "text", array: true, default: () => "'{}'" })
  allergens!: Allergen[];

  /** Translated text fields, for example `{ "hu": { "name": "…" } }`. */
  @Column({ type: "jsonb", default: () => "'{}'" })
  translations!: Translations<"name">;
}
