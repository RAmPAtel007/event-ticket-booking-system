import type { User } from '../../src/domain/entities/user';
import { emailTaken } from '../../src/domain/errors';
import type { UserRepository } from '../../src/domain/repositories/user-repository';
import type { Email } from '../../src/domain/value-objects/email';

/** Test double for UserRepository: same behaviour, stored in memory. */
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();

  async create(user: User): Promise<void> {
    if (await this.findByEmail(user.email)) throw emailTaken();
    this.users.set(user.id, user);
  }

  async findByEmail(email: Email): Promise<User | undefined> {
    return [...this.users.values()].find((user) => user.email.equals(email));
  }

  async findById(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  /** Test helper: everything currently stored. */
  all(): User[] {
    return [...this.users.values()];
  }
}
