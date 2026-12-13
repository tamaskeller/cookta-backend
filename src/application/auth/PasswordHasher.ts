/** Hashes and checks passwords. Infrastructure implements it with bcrypt (BcryptPasswordHasher). */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}
