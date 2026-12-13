import type { Role } from "../../domain/users/Role";

/** Who is calling, as read from a valid login token. */
export interface AuthUser {
  id: string;
  role: Role;
}
