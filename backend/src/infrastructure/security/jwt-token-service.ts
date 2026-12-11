import jwt, { type SignOptions, TokenExpiredError } from 'jsonwebtoken';
import { UnauthorizedError } from '../../domain/errors';
import type { TokenService } from '../../domain/ports/token-service';
import { type AuthenticatedUser, USER_ROLES } from '../../domain/value-objects/user-role';

/** Pinned so a token can never choose its own algorithm (e.g. "none"). */
const ALGORITHM = 'HS256';

export interface JwtSettings {
  secret: string;
  /** A duration such as "1h", already validated by the config loader. */
  expiresIn: string;
}

function invalidToken(): UnauthorizedError {
  return new UnauthorizedError('INVALID_TOKEN', 'Your sign-in is not valid. Please sign in again.');
}

/** Signed (HMAC-SHA256) JSON Web Tokens holding only the user's id (sub) and role. */
export class JwtTokenService implements TokenService {
  constructor(private readonly settings: JwtSettings) {}

  issue(user: AuthenticatedUser): string {
    return jwt.sign({ role: user.role }, this.settings.secret, {
      algorithm: ALGORITHM,
      subject: user.id,
      expiresIn: this.settings.expiresIn as SignOptions['expiresIn'],
    });
  }

  verify(token: string): AuthenticatedUser {
    let payload: string | jwt.JwtPayload;
    try {
      payload = jwt.verify(token, this.settings.secret, { algorithms: [ALGORITHM] });
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        throw new UnauthorizedError(
          'TOKEN_EXPIRED',
          'Your session has expired. Please sign in again.',
        );
      }
      throw invalidToken();
    }

    // A valid signature proves who issued the token, not that its claims make sense.
    if (typeof payload === 'string' || typeof payload.sub !== 'string' || !payload.sub) {
      throw invalidToken();
    }
    const role = USER_ROLES.find((known) => known === payload.role);
    if (!role) throw invalidToken();
    return { id: payload.sub, role };
  }
}
