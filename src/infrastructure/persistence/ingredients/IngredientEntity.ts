import { Column, Entity, PrimaryColumn } from "typeorm";
import { INGREDIENT_CATEGORIES, type IngredientCategory } from "../../../domain/ingredients/IngredientCategory";

@Entity("ingredients")
export class IngredientEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100, unique: true })
  name!: string;

  @Column({ type: "enum", enum: [...INGREDIENT_CATEGORIES], enumName: "ingredient_category", default: "other" })
  category!: IngredientCategory;
}
