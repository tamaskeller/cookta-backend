import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import { RecipeEntity } from "../recipes/RecipeEntity";
import { UserEntity } from "../users/UserEntity";

@Entity("ratings")
@Unique(["recipeId", "userId"]) // business rule 1: one rating per user per recipe
@Check(`"stars" BETWEEN 1 AND 5`)
export class RatingEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ name: "recipe_id", type: "uuid" })
  recipeId!: string;

  @ManyToOne(() => RecipeEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "recipe_id" })
  recipe?: RecipeEntity;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id" })
  user?: UserEntity;

  @Column({ type: "smallint" })
  stars!: number;

  @Column({ type: "varchar", length: 500, nullable: true })
  comment!: string | null;

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date;
}
