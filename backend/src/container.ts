import type { Express } from 'express';
import type { Pool } from 'pg';
import { createApp } from './app';
import type { AppConfig } from './config/env';
import { PgUnitOfWork } from './db/pg-unit-of-work';
import { createPool, pingDatabase } from './db/pool';
import type { Logger } from './infrastructure/logger';
import { JwtTokenService } from './infrastructure/security/jwt-token-service';
import { ScryptPasswordHasher } from './infrastructure/security/scrypt-password-hasher';
import { createAuthenticate } from './middleware/authenticate';
import { PgEventRepository } from './repositories/pg-event-repository';
import { PgUserRepository } from './repositories/pg-user-repository';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';

export interface Container {
  app: Express;
  /** Exposed so the server can run migrations and close connections on shutdown. */
  pool: Pool;
  /** Exposed for command-line tasks such as creating the first admin. */
  authService: AuthService;
  /** Exposed for command-line tasks such as seeding a demo deployment. */
  eventService: EventService;
}

const systemClock = { now: () => new Date() };

/** Composition root: the one place that creates real infrastructure and wires it together. */
export function createContainer(config: AppConfig, logger: Logger): Container {
  const pool = createPool(config.database);
  const eventService = new EventService({
    eventRepository: new PgEventRepository(pool),
    clock: systemClock,
  });

  const tokenService = new JwtTokenService(config.jwt);
  const authService = new AuthService({
    userRepository: new PgUserRepository(pool),
    passwordHasher: new ScryptPasswordHasher(),
    tokenService,
  });

  const bookingService = new BookingService({
    unitOfWork: new PgUnitOfWork(pool),
    clock: systemClock,
  });

  const app = createApp({
    eventService,
    authService,
    bookingService,
    authenticate: createAuthenticate(tokenService),
    checkDatabase: () => pingDatabase(pool),
    logger,
    frontendDir: config.frontendDir,
    trustProxy: config.trustProxy,
  });
  return { app, pool, authService, eventService };
}
