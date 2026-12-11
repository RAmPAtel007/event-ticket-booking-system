import { ValidationError } from '../errors';
import { Email } from '../value-objects/email';
import { type AuthenticatedUser, USER_ROLES, type UserRole } from '../value-objects/user-role';

const MAX_NAME_LENGTH = 100;

/** Raw input, as it arrives from the auth service or a database row. */
export interface CreateUserProps {
  id: string;
  name: string;
  email: string;
  /** Never the password itself: only the output of a PasswordHasher. */
  passwordHash: string;
  role: string;
}

interface UserState {
  id: string;
  name: string;
  email: Email;
  passwordHash: string;
  role: UserRole;
}

function requireName(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_NAME_LENGTH) {
    throw new ValidationError(
      'INVALID_USER_NAME',
      `Name must be between 1 and ${MAX_NAME_LENGTH} characters.`,
    );
  }
  return trimmed;
}

function requireRole(value: string): UserRole {
  const role = USER_ROLES.find((known) => known === value);
  if (!role) {
    throw new ValidationError('INVALID_ROLE', `Role must be one of: ${USER_ROLES.join(', ')}.`);
  }
  return role;
}

/** Someone with an account. Instances are always valid. */
export class User {
  private constructor(private readonly state: UserState) {}

  static create(props: CreateUserProps): User {
    return new User({
      id: props.id,
      name: requireName(props.name),
      email: Email.create(props.email),
      passwordHash: props.passwordHash,
      role: requireRole(props.role),
    });
  }

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  get email(): Email {
    return this.state.email;
  }

  get passwordHash(): string {
    return this.state.passwordHash;
  }

  get role(): UserRole {
    return this.state.role;
  }

  isAdmin(): boolean {
    return this.state.role === 'admin';
  }

  /** The identity carried in a sign-in token: nothing personal, nothing secret. */
  toAuthenticatedUser(): AuthenticatedUser {
    return { id: this.state.id, role: this.state.role };
  }
}
