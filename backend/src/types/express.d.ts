import type { AuthenticatedUser } from '../domain/value-objects/user-role';

declare global {
  namespace Express {
    interface Request {
      /** Set by the authentication middleware; undefined on public routes. */
      user?: AuthenticatedUser;
    }
  }
}

export {};
