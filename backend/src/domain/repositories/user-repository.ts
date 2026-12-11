import type { User } from '../entities/user';
import type { Email } from '../value-objects/email';

/** Persistence contract for user accounts; the PostgreSQL version lives in src/repositories. */
export interface UserRepository {
  /** Throws ConflictError EMAIL_TAKEN if the email (in any letter case) is already used. */
  create(user: User): Promise<void>;
  findByEmail(email: Email): Promise<User | undefined>;
  findById(id: string): Promise<User | undefined>;
}
