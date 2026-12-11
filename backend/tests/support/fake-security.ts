import { UnauthorizedError } from '../../src/domain/errors';
import type { PasswordHasher } from '../../src/domain/ports/password-hasher';
import type { TokenService } from '../../src/domain/ports/token-service';
import type { AuthenticatedUser, UserRole } from '../../src/domain/value-objects/user-role';

/** Fast, readable stand-in for scrypt. The real hasher has its own tests. */
export class FakePasswordHasher implements PasswordHasher {
  readonly verifiedHashes: string[] = [];

  async hash(password: string): Promise<string> {
    return `hashed:${password}`;
  }

  async verify(password: string, storedHash: string): Promise<boolean> {
    this.verifiedHashes.push(storedHash);
    return storedHash === `hashed:${password}`;
  }
}

/** Readable stand-in for JWTs: "token:<id>:<role>". The real service has its own tests. */
export class FakeTokenService implements TokenService {
  issue(user: AuthenticatedUser): string {
    return `token:${user.id}:${user.role}`;
  }

  verify(token: string): AuthenticatedUser {
    const [prefix, id, role] = token.split(':');
    if (prefix !== 'token' || !id || (role !== 'user' && role !== 'admin')) {
      throw new UnauthorizedError('INVALID_TOKEN', 'Your sign-in is not valid.');
    }
    return { id, role: role satisfies UserRole };
  }
}
