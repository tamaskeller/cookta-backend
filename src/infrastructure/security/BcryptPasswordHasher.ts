import bcrypt from "bcryptjs";
import type { PasswordHasher } from "../../application/auth/PasswordHasher";

const COST = 10;

/** bcrypt, through bcryptjs: the same algorithm in plain JavaScript, so nothing native has to build. */
export class BcryptPasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return bcrypt.hash(password, COST);
  }

  verify(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
