import type { AuthUser } from "./AuthUser";

/** Issues and checks login tokens. Infrastructure implements it with JWT (JwtTokenService). */
export interface TokenService {
  issue(user: AuthUser): string;
  /** The user the token belongs to, or null when it's invalid or expired. */
  verify(token: string): AuthUser | null;
}
