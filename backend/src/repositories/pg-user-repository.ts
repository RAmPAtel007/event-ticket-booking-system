import { isPostgresError, PG_UNIQUE_VIOLATION } from '../db/postgres-errors';
import type { Queryable } from '../db/queryable';
import { isUuid } from '../db/uuid';
import { User } from '../domain/entities/user';
import { emailTaken } from '../domain/errors';
import type { UserRepository } from '../domain/repositories/user-repository';
import type { Email } from '../domain/value-objects/email';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
}

const COLUMNS = 'id, name, email, password_hash, role';

function toUser(row: UserRow): User {
  return User.create({
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
  });
}

/** UserRepository backed by PostgreSQL. Every query is parameterised. */
export class PgUserRepository implements UserRepository {
  constructor(private readonly db: Queryable) {}

  async create(user: User): Promise<void> {
    try {
      await this.db.query(`INSERT INTO users (${COLUMNS}) VALUES ($1, $2, $3, $4, $5)`, [
        user.id,
        user.name,
        user.email.value,
        user.passwordHash,
        user.role,
      ]);
    } catch (error) {
      // The unique index on lower(email) also catches two sign-ups racing each other.
      if (isPostgresError(error, PG_UNIQUE_VIOLATION, 'users_email_lower_key')) {
        throw emailTaken();
      }
      throw error;
    }
  }

  async findByEmail(email: Email): Promise<User | undefined> {
    return this.findOne(`SELECT ${COLUMNS} FROM users WHERE lower(email) = $1`, [email.value]);
  }

  async findById(id: string): Promise<User | undefined> {
    if (!isUuid(id)) return undefined;
    return this.findOne(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  }

  private async findOne(sql: string, values: unknown[]): Promise<User | undefined> {
    const result = await this.db.query<UserRow>(sql, values);
    const row = result.rows[0];
    return row && toUser(row);
  }
}
