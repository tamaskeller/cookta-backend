import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import type { Translations } from "../../../domain/shared/Language";
import { RecipeEntity } from "./RecipeEntity";

@Entity("recipe_steps")
@Unique(["recipeId", "position"])
@Check(`"active_seconds" IS NULL OR "active_seconds" > 0`)
@Check(`"waiting_seconds" IS NULL OR "waiting_seconds" > 0`)
export class RecipeStepEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ name: "recipe_id", type: "uuid" })
  recipeId!: string;

  @ManyToOne(() => RecipeEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "recipe_id" })
  recipe?: RecipeEntity;

  @Column({ type: "integer" })
  position!: number;

  @Column({ type: "text" })
  description!: string;

  @Column({ type: "text", nullable: true })
  tips!: string | null;

  @Column({ name: "active_seconds", type: "integer", nullable: true })
  activeSeconds!: number | null;

  @Column({ name: "waiting_seconds", type: "integer", nullable: true })
  waitingSeconds!: number | null;

  /** Translated text fields, for example `{ "hu": { "description": "…" } }`. */
  @Column({ type: "jsonb", default: () => "'{}'" })
  translations!: Translations<"description" | "tips">;
}
