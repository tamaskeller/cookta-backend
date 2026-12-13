import jwt, { type SignOptions } from "jsonwebtoken";
import type { AuthUser } from "../../application/auth/AuthUser";
import type { TokenService } from "../../application/auth/TokenService";
import { ROLES, type Role } from "../../domain/users/Role";

/** Login tokens as signed JWTs: the user's ID in `sub`, their role in `role`. */
export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  issue(user: AuthUser): string {
    return jwt.sign({ role: user.role }, this.secret, {
      subject: user.id,
      expiresIn: this.expiresIn as SignOptions["expiresIn"],
      algorithm: "HS256",
    });
  }

  verify(token: string): AuthUser | null {
    try {
      const payload = jwt.verify(token, this.secret, { algorithms: ["HS256"] });
      if (typeof payload === "string" || !payload.sub) return null;
      const role = payload.role as Role;
      return ROLES.includes(role) ? { id: payload.sub, role } : null;
    } catch {
      return null;
    }
  }
}
