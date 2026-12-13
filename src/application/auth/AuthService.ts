import { randomUUID } from "node:crypto";
import { User } from "../../domain/users/User";
import type { UserRepository } from "../../domain/users/UserRepository";
import type { EmailSender } from "../shared/EmailSender";
import { ConflictError, UnauthorizedError } from "../shared/errors";
import type { AuthResponse, LoginRequest, RegisterRequest, UserDto } from "./dto";
import type { PasswordHasher } from "./PasswordHasher";
import type { TokenService } from "./TokenService";
import { UserMapper } from "./UserMapper";

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly email: EmailSender,
    private readonly onEmailError: (error: unknown) => void,
  ) {}

  /** Registers the user, logs them in, and sends the welcome email. */
  async register(request: RegisterRequest): Promise<AuthResponse> {
    if (await this.users.findByEmail(User.normalizedEmail(request.email))) {
      throw new ConflictError("This email is already registered.");
    }
    const user = User.register({
      id: randomUUID(),
      email: request.email,
      displayName: request.displayName,
      passwordHash: await this.hasher.hash(request.password),
      now: new Date(),
    });
    await this.users.save(user);
    // A failed email mustn't fail the registration; it's only logged.
    this.email.sendWelcome({ email: user.email, displayName: user.displayName }).catch(this.onEmailError);
    return this.authResponse(user);
  }

  async login(request: LoginRequest): Promise<AuthResponse> {
    const user = await this.users.findByEmail(User.normalizedEmail(request.email));
    // The same answer for an unknown email and a wrong password, so emails can't be probed.
    if (!user || !(await this.hasher.verify(request.password, user.passwordHash))) {
      throw new UnauthorizedError("Wrong email or password.");
    }
    return this.authResponse(user);
  }

  async me(userId: string): Promise<UserDto> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedError("This account no longer exists.");
    return UserMapper.toDto(user);
  }

  private authResponse(user: User): AuthResponse {
    return { token: this.tokens.issue({ id: user.id, role: user.role }), user: UserMapper.toDto(user) };
  }
}
