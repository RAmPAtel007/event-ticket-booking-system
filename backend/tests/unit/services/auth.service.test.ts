import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, UnauthorizedError, ValidationError } from '../../../src/domain/errors';
import { AuthService } from '../../../src/services/auth.service';
import { FakePasswordHasher, FakeTokenService } from '../../support/fake-security';
import { InMemoryUserRepository } from '../../support/in-memory-user-repository';

const ASHA = { name: 'Asha Rao', email: 'Asha@Example.com', password: 'correct horse' };

describe('AuthService', () => {
  let userRepository: InMemoryUserRepository;
  let passwordHasher: FakePasswordHasher;
  let service: AuthService;
  let nextId: number;

  beforeEach(() => {
    userRepository = new InMemoryUserRepository();
    passwordHasher = new FakePasswordHasher();
    nextId = 0;
    service = new AuthService({
      userRepository,
      passwordHasher,
      tokenService: new FakeTokenService(),
      generateId: () => `user-${++nextId}`,
    });
  });

  describe('register', () => {
    it('creates an ordinary user and signs them in', async () => {
      const { user, token } = await service.register(ASHA);

      expect(user.id).toBe('user-1');
      expect(user.name).toBe('Asha Rao');
      expect(user.email.value).toBe('asha@example.com');
      expect(user.role).toBe('user');
      expect(token).toBe('token:user-1:user');
    });

    it('stores a hash of the password, never the password itself', async () => {
      await service.register(ASHA);

      const [stored] = userRepository.all();
      expect(stored?.passwordHash).toBe('hashed:correct horse');
    });

    it('rejects a weak password as WEAK_PASSWORD and stores nothing', async () => {
      const attempt = service.register({ ...ASHA, password: 'short' });

      await expect(attempt).rejects.toThrow(ValidationError);
      await expect(attempt).rejects.toMatchObject({ code: 'WEAK_PASSWORD' });
      expect(userRepository.all()).toEqual([]);
    });

    it('rejects an invalid email as INVALID_EMAIL and stores nothing', async () => {
      await expect(service.register({ ...ASHA, email: 'not-an-email' })).rejects.toMatchObject({
        code: 'INVALID_EMAIL',
      });
      expect(userRepository.all()).toEqual([]);
    });

    it('rejects an email already registered, in any letter case, as EMAIL_TAKEN', async () => {
      await service.register(ASHA);

      const attempt = service.register({ ...ASHA, email: 'ASHA@example.COM' });

      await expect(attempt).rejects.toThrow(ConflictError);
      await expect(attempt).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
    });
  });

  describe('createAdmin', () => {
    const ADMIN = { name: 'Site Admin', email: 'Admin@Example.com', password: 'a long admin pass' };

    it('creates an account with the admin role', async () => {
      const admin = await service.createAdmin(ADMIN);

      expect(admin.role).toBe('admin');
      expect(admin.email.value).toBe('admin@example.com');
      expect(userRepository.all().map((user) => user.role)).toEqual(['admin']);
    });

    it('stores a hash of the password, never the password itself', async () => {
      await service.createAdmin(ADMIN);

      expect(userRepository.all()[0]?.passwordHash).toBe('hashed:a long admin pass');
    });

    it('lets the new admin sign in and receive an admin token', async () => {
      await service.createAdmin(ADMIN);

      const { token } = await service.login({ email: ADMIN.email, password: ADMIN.password });

      expect(token).toBe('token:user-1:admin');
    });

    it('applies the same password and email rules as registration', async () => {
      await expect(service.createAdmin({ ...ADMIN, password: 'short' })).rejects.toMatchObject({
        code: 'WEAK_PASSWORD',
      });
      await expect(service.createAdmin({ ...ADMIN, email: 'nope' })).rejects.toMatchObject({
        code: 'INVALID_EMAIL',
      });
      expect(userRepository.all()).toEqual([]);
    });

    it('refuses an email that already has an account, rather than taking it over', async () => {
      await service.register({ ...ASHA, email: 'admin@example.com' });

      const attempt = service.createAdmin(ADMIN);

      await expect(attempt).rejects.toThrow(ConflictError);
      await expect(attempt).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
      expect(userRepository.all().map((user) => user.role)).toEqual(['user']);
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      await service.register(ASHA);
    });

    it('signs in with the right email and password, ignoring the email letter case', async () => {
      const { user, token } = await service.login({
        email: 'ASHA@example.com',
        password: 'correct horse',
      });

      expect(user.id).toBe('user-1');
      expect(token).toBe('token:user-1:user');
    });

    it.each([
      ['a wrong password', { email: ASHA.email, password: 'wrong horse' }],
      ['an unknown email', { email: 'nobody@example.com', password: 'correct horse' }],
      ['a malformed email', { email: 'nobody', password: 'correct horse' }],
    ])('refuses %s with the same INVALID_CREDENTIALS error', async (_label, credentials) => {
      const attempt = service.login(credentials);

      await expect(attempt).rejects.toThrow(UnauthorizedError);
      await expect(attempt).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
      });
    });

    it('still checks a password for an unknown email, so timing does not reveal who has an account', async () => {
      passwordHasher.verifiedHashes.length = 0;

      await service
        .login({ email: 'nobody@example.com', password: 'correct horse' })
        .catch(() => {});

      expect(passwordHasher.verifiedHashes).toHaveLength(1);
    });
  });
});
