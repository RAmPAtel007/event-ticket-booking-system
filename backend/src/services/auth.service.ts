import { User } from '../domain/entities/user';
import { emailTaken, UnauthorizedError } from '../domain/errors';
import type { PasswordHasher } from '../domain/ports/password-hasher';
import type { TokenService } from '../domain/ports/token-service';
import type { UserRepository } from '../domain/repositories/user-repository';
import { Email } from '../domain/value-objects/email';
import { assertAcceptablePassword } from '../domain/value-objects/password-policy';
import type { UserRole } from '../domain/value-objects/user-role';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

/** A signed-in user and the bearer token that proves it. */
export interface AuthResult {
  user: User;
  token: string;
}

export interface AuthServiceDependencies {
  userRepository: UserRepository;
  passwordHasher: PasswordHasher;
  tokenService: TokenService;
  generateId?: () => string;
}

function invalidCredentials(): UnauthorizedError {
  return new UnauthorizedError('INVALID_CREDENTIALS', 'Email or password is incorrect.');
}

function emailOrUndefined(raw: string): Email | undefined {
  try {
    return Email.create(raw);
  } catch {
    return undefined;
  }
}

/** Creating accounts and signing in. Knows nothing about HTTP, SQL or how hashing works. */
export class AuthService {
  private readonly userRepository: UserRepository;
  private readonly passwordHasher: PasswordHasher;
  private readonly tokenService: TokenService;
  private readonly generateId: () => string;
  /** Checked when an email is unknown, so a failed sign-in takes the same time either way. */
  private readonly decoyHash: Promise<string>;

  constructor({
    userRepository,
    passwordHasher,
    tokenService,
    generateId = () => crypto.randomUUID(),
  }: AuthServiceDependencies) {
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
    this.tokenService = tokenService;
    this.generateId = generateId;
    this.decoyHash = passwordHasher.hash(crypto.randomUUID());
  }

  /** Creates an ordinary user (never an admin) and signs them in. */
  async register(input: RegisterInput): Promise<AuthResult> {
    const user = await this.createAccount(input, 'user');
    return this.signIn(user);
  }

  /**
   * Creates an administrator. Only reachable from the command line (never over HTTP),
   * and never takes over an existing account.
   */
  createAdmin(input: RegisterInput): Promise<User> {
    return this.createAccount(input, 'admin');
  }

  /** One error for every failure, so the response never reveals which accounts exist. */
  async login({ email, password }: LoginInput): Promise<AuthResult> {
    const address = emailOrUndefined(email);
    const user = address && (await this.userRepository.findByEmail(address));
    const hash = user?.passwordHash ?? (await this.decoyHash);

    const passwordMatches = await this.passwordHasher.verify(password, hash);
    if (!user || !passwordMatches) throw invalidCredentials();
    return this.signIn(user);
  }

  /** Shared by sign-up and admin creation, so both follow exactly the same rules. */
  private async createAccount(
    { name, email, password }: RegisterInput,
    role: UserRole,
  ): Promise<User> {
    assertAcceptablePassword(password);
    const address = Email.create(email);
    if (await this.userRepository.findByEmail(address)) throw emailTaken();

    const user = User.create({
      id: this.generateId(),
      name,
      email: address.value,
      passwordHash: await this.passwordHasher.hash(password),
      role,
    });
    await this.userRepository.create(user);
    return user;
  }

  private signIn(user: User): AuthResult {
    return { user, token: this.tokenService.issue(user.toAuthenticatedUser()) };
  }
}
