import { DomainError } from "../errors/DomainError";
import type { Role } from "./Role";

export class User {
  private constructor(
    readonly id: string,
    readonly email: string,
    readonly displayName: string,
    readonly passwordHash: string,
    readonly role: Role,
    readonly createdAt: Date,
  ) {}

  /** A new user with the `user` role. The email is stored in lower case. */
  static register(params: { id: string; email: string; displayName: string; passwordHash: string; now: Date }): User {
    const displayName = params.displayName.trim();
    if (displayName.length === 0) throw new DomainError("A display name is required.");
    return new User(params.id, User.normalizedEmail(params.email), displayName, params.passwordHash, "user", params.now);
  }

  static restore(params: {
    id: string;
    email: string;
    displayName: string;
    passwordHash: string;
    role: Role;
    createdAt: Date;
  }): User {
    return new User(params.id, params.email, params.displayName, params.passwordHash, params.role, params.createdAt);
  }

  static normalizedEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
