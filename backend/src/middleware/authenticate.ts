import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../domain/errors';
import type { TokenService } from '../domain/ports/token-service';

/** "Bearer <token>", scheme in any letter case (RFC 6750). */
const BEARER = /^Bearer\s+(\S+)$/i;

function signInRequired(): UnauthorizedError {
  return new UnauthorizedError('AUTHENTICATION_REQUIRED', 'Please sign in to continue.');
}

/**
 * Reads the bearer token, verifies it and records who is signed in on req.user.
 * Any failure becomes a 401 through the central error handler.
 */
export function createAuthenticate(tokenService: TokenService): RequestHandler {
  return (req, _res, next) => {
    const match = BEARER.exec(req.header('authorization') ?? '');
    if (!match?.[1]) throw signInRequired();

    req.user = tokenService.verify(match[1]);
    next();
  };
}
