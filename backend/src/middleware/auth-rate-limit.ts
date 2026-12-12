import { rateLimit } from 'express-rate-limit';

export interface RateLimitSettings {
  windowMs: number;
  /** Requests allowed per client address within one window. */
  limit: number;
}

/** 20 sign-in or register attempts per 15 minutes per address (OWASP brute-force guidance). */
export const DEFAULT_AUTH_RATE_LIMIT: RateLimitSettings = { windowMs: 15 * 60 * 1000, limit: 20 };

/**
 * Slows down password guessing and mass sign-ups. Keyed by client IP, which is only right
 * behind a proxy when Express's "trust proxy" is set to match it (see TRUST_PROXY).
 */
export function createAuthRateLimit({ windowMs, limit }: RateLimitSettings) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res
        .status(429)
        .setHeader('Retry-After', String(Math.ceil(windowMs / 1000)))
        .json({
          error: {
            code: 'TOO_MANY_REQUESTS',
            message: 'Too many attempts. Please wait a few minutes and try again.',
          },
        });
    },
  });
}
