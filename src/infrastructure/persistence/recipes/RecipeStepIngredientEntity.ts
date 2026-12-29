import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import { UNITS, type Unit } from "../../../domain/recipes/Unit";
import { IngredientEntity } from "../ingredients/IngredientEntity";
import { RecipeStepEntity } from "./RecipeStepEntity";

@Entity("recipe_step_ingredients")
@Unique(["stepId", "position"])
@Check(`"amount" IS NULL OR "amount" > 0`)
export class RecipeStepIngredientEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ name: "step_id", type: "uuid" })
  stepId!: string;

  @ManyToOne(() => RecipeStepEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "step_id" })
  step?: RecipeStepEntity;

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
}
