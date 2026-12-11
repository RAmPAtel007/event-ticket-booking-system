import type { Express, RequestHandler } from 'express';
import type { Pool } from 'pg';
import { createApp } from './app';
import type { AppConfig } from './config/env';
import { createPool, pingDatabase } from './db/pool';
import { UnauthorizedError } from './domain/errors';
import type { Logger } from './infrastructure/logger';
import { JwtTokenService } from './infrastructure/security/jwt-token-service';
import { ScryptPasswordHasher } from './infrastructure/security/scrypt-password-hasher';
import { PgEventRepository } from './repositories/pg-event-repository';
import { PgUserRepository } from './repositories/pg-user-repository';
import { AuthService } from './services/auth.service';
import { EventService } from './services/event.service';

export interface Container {
  app: Express;
  /** Exposed so the server can run migrations and close connections on shutdown. */
  pool: Pool;
}

const systemClock = { now: () => new Date() };

/**
 * Sign-in does not exist yet, so every protected route answers 401.
 * The auth module replaces this with JWT verification.
 */
const rejectUntilSignInExists: RequestHandler = () => {
  throw new UnauthorizedError('AUTHENTICATION_REQUIRED', 'Please sign in to continue.');
};

/** Composition root: the one place that creates real infrastructure and wires it together. */
export function createContainer(config: AppConfig, logger: Logger): Container {
  const pool = createPool(config.database);
  const eventService = new EventService({
    eventRepository: new PgEventRepository(pool),
    clock: systemClock,
  });

  const authService = new AuthService({
    userRepository: new PgUserRepository(pool),
    passwordHasher: new ScryptPasswordHasher(),
    tokenService: new JwtTokenService(config.jwt),
  });

  const app = createApp({
    eventService,
    authService,
    authenticate: rejectUntilSignInExists,
    checkDatabase: () => pingDatabase(pool),
    logger,
  });
  return { app, pool };
}
