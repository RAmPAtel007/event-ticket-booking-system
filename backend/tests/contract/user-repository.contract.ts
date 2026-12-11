import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { type CreateUserProps, User } from '../../src/domain/entities/user';
import { ConflictError } from '../../src/domain/errors';
import type { UserRepository } from '../../src/domain/repositories/user-repository';
import { Email } from '../../src/domain/value-objects/email';

/** Returns a repository with nothing stored in it. */
export type UserRepositoryFactory = () => Promise<UserRepository>;

function newUser(overrides: Partial<CreateUserProps> = {}): User {
  return User.create({
    id: randomUUID(),
    name: 'Asha Rao',
    email: 'asha@example.com',
    passwordHash: 'scrypt$32768$8$1$c2FsdA==$a2V5',
    role: 'user',
    ...overrides,
  });
}

/** Every field, including the hash, in a comparable form. */
function view(user: User | undefined) {
  return (
    user && {
      id: user.id,
      name: user.name,
      email: user.email.value,
      role: user.role,
      passwordHash: user.passwordHash,
    }
  );
}

/** The behaviour every UserRepository must have: run against the fake and PostgreSQL. */
export function userRepositoryContract(makeEmptyRepository: UserRepositoryFactory): void {
  let repository: UserRepository;

  beforeEach(async () => {
    repository = await makeEmptyRepository();
  });

  describe('create and find', () => {
    it('stores a user and finds them by email with every field intact', async () => {
      const user = newUser({ role: 'admin' });

      await repository.create(user);

      expect(view(await repository.findByEmail(Email.create('asha@example.com')))).toEqual(
        view(user),
      );
    });

    it('finds a stored user by id', async () => {
      const user = newUser();
      await repository.create(user);

      expect(view(await repository.findById(user.id))).toEqual(view(user));
    });

    it('returns undefined for an unknown email', async () => {
      expect(await repository.findByEmail(Email.create('nobody@example.com'))).toBeUndefined();
    });

    it('returns undefined for an unknown id', async () => {
      expect(await repository.findById(randomUUID())).toBeUndefined();
    });

    it('returns undefined for an id that is not a UUID', async () => {
      expect(await repository.findById('not-a-uuid')).toBeUndefined();
    });
  });

  describe('unique email', () => {
    it('rejects a second account with the same email as EMAIL_TAKEN', async () => {
      await repository.create(newUser({ email: 'asha@example.com' }));

      const attempt = repository.create(newUser({ email: 'ASHA@example.com', name: 'Other' }));

      await expect(attempt).rejects.toThrow(ConflictError);
      await expect(attempt).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
    });
  });
}
