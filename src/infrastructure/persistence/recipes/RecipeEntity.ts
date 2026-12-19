import { Check, Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryColumn } from "typeorm";
import type { Translations } from "../../../domain/shared/Language";
import type { Cuisine } from "../../../domain/ingredients/Tags";
import { DIFFICULTIES, type Difficulty } from "../../../domain/recipes/Difficulty";
import { TERMS, type Term } from "../../../domain/recipes/Term";
import { UserEntity } from "../users/UserEntity";
import { RecipeIngredientEntity } from "./RecipeIngredientEntity";

@Entity("recipes")
@Check(`"servings" IS NULL OR "servings" > 0`)
@Check(`"total_time_minutes" IS NULL OR "total_time_minutes" > 0`)
export class RecipeEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Index()
  @Column({ name: "author_id", type: "uuid" })
  authorId!: string;

  @ManyToOne(() => UserEntity, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "author_id" })
  author?: UserEntity;

  @Column({ type: "varchar", length: 200 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "text", nullable: true })
  instructions!: string | null;

  @Column({ type: "integer", nullable: true })
  servings!: number | null;

  @Column({ name: "total_time_minutes", type: "integer", nullable: true })
  totalTimeMinutes!: number | null;

  @Column({ type: "enum", enum: [...DIFFICULTIES], enumName: "recipe_difficulty", nullable: true })
  difficulty!: Difficulty | null;

  @Column({ type: "enum", enum: [...TERMS], enumName: "recipe_term", nullable: true })
  term!: Term | null;

  @Column({ type: "text", array: true, default: () => "'{}'" })
  cuisines!: Cuisine[];

  @Column({ name: "image_url", type: "varchar", length: 500, nullable: true })
  imageUrl!: string | null;

  /** In the Cookta app's catalog. Only admins set it; new recipes start unpublished. */
  @Column({ name: "is_published", type: "boolean", default: false })
  isPublished!: boolean;

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date;

  @OneToMany(() => RecipeIngredientEntity, (line) => line.recipe)
  lines?: RecipeIngredientEntity[];

  /** Translated text fields, for example `{ "hu": { "title": "…" } }`. */
  @Column({ type: "jsonb", default: () => "'{}'" })
  translations!: Translations<"title" | "description" | "instructions">;
}
