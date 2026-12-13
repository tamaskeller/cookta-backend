import { Column, Entity, PrimaryColumn } from "typeorm";
import { ROLES, type Role } from "../../../domain/users/Role";

@Entity("users")
export class UserEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 254, unique: true })
  email!: string;

  @Column({ name: "display_name", type: "varchar", length: 100 })
  displayName!: string;

  @Column({ name: "password_hash", type: "varchar", length: 100 })
  passwordHash!: string;

  @Column({ type: "enum", enum: [...ROLES], enumName: "user_role", default: "user" })
  role!: Role;

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;
}
