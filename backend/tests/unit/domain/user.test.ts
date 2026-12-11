import { describe, expect, it } from 'vitest';
import { type CreateUserProps, User } from '../../../src/domain/entities/user';
import { ValidationError } from '../../../src/domain/errors';
import { assertAcceptablePassword } from '../../../src/domain/value-objects/password-policy';

function validUserProps(overrides: Partial<CreateUserProps> = {}): CreateUserProps {
  return {
    id: 'user-1',
    name: 'Asha Rao',
    email: 'asha@example.com',
    passwordHash: 'scrypt$hash',
    role: 'user',
    ...overrides,
  };
}

describe('User', () => {
  it('is created from valid properties, with the name trimmed and the email normalised', () => {
    const user = User.create(validUserProps({ name: '  Asha Rao ', email: 'ASHA@example.com' }));

    expect(user.id).toBe('user-1');
    expect(user.name).toBe('Asha Rao');
    expect(user.email.value).toBe('asha@example.com');
    expect(user.passwordHash).toBe('scrypt$hash');
    expect(user.role).toBe('user');
  });

  it.each(['', '   ', 'x'.repeat(101)])('rejects the name %j as INVALID_USER_NAME', (name) => {
    expect(() => User.create(validUserProps({ name }))).toThrow(
      expect.objectContaining({ code: 'INVALID_USER_NAME' }),
    );
  });

  it('rejects an unknown role as INVALID_ROLE', () => {
    expect(() => User.create(validUserProps({ role: 'superuser' }))).toThrow(
      expect.objectContaining({ code: 'INVALID_ROLE' }),
    );
  });

  it('rejects an invalid email address', () => {
    expect(() => User.create(validUserProps({ email: 'nope' }))).toThrow(ValidationError);
  });

  it('knows whether it is an admin', () => {
    expect(User.create(validUserProps({ role: 'admin' })).isAdmin()).toBe(true);
    expect(User.create(validUserProps({ role: 'user' })).isAdmin()).toBe(false);
  });

  it('describes itself to the rest of the app by id and role only', () => {
    expect(User.create(validUserProps({ role: 'admin' })).toAuthenticatedUser()).toEqual({
      id: 'user-1',
      role: 'admin',
    });
  });
});

describe('assertAcceptablePassword', () => {
  it('accepts a password of 8 to 128 characters', () => {
    expect(() => assertAcceptablePassword('8 chars!')).not.toThrow();
    expect(() => assertAcceptablePassword('p'.repeat(128))).not.toThrow();
  });

  it.each(['', 'short', '7 chars', 'p'.repeat(129)])('rejects %j as WEAK_PASSWORD', (password) => {
    expect(() => assertAcceptablePassword(password)).toThrow(ValidationError);
    expect(() => assertAcceptablePassword(password)).toThrow(
      expect.objectContaining({ code: 'WEAK_PASSWORD' }),
    );
  });

  it('never repeats the password in the error', () => {
    try {
      assertAcceptablePassword('secret1');
    } catch (error) {
      expect(JSON.stringify(error)).not.toContain('secret1');
      expect((error as Error).message).not.toContain('secret1');
    }
  });
});
