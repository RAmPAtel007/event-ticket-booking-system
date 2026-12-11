import type { AuthenticatedUser } from '../value-objects/user-role';

/** Issues and checks the bearer tokens that prove who is signed in. */
export interface TokenService {
  issue(user: AuthenticatedUser): string;
  /** Returns the user the token was issued to; throws UnauthorizedError if it is not valid. */
  verify(token: string): AuthenticatedUser;
}
