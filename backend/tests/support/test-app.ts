import type { RequestHandler } from 'express';
import { vi } from 'vitest';
import { createApp } from '../../src/app';
import { UnauthorizedError } from '../../src/domain/errors';
import { AuthService } from '../../src/services/auth.service';
import { BookingService } from '../../src/services/booking.service';
import { EventService } from '../../src/services/event.service';
import { NOW } from './event-fixtures';
import { FixedClock } from './fixed-clock';
import { FakePasswordHasher, FakeTokenService } from './fake-security';
import { InMemoryBookingRepository } from './in-memory-booking-repository';
import { InMemoryEventRepository } from './in-memory-event-repository';
import { InMemoryUnitOfWork } from './in-memory-unit-of-work';
import { InMemoryUserRepository } from './in-memory-user-repository';

export const ADMIN_TOKEN = 'test-admin-token';
export const USER_TOKEN = 'test-user-token';

export const asAdmin = { Authorization: `Bearer ${ADMIN_TOKEN}` };
export const asUser = { Authorization: `Bearer ${USER_TOKEN}` };

/**
 * Stands in for JWT authentication in HTTP tests, so they focus on the routes.
 * The real authentication middleware has its own tests.
 */
const fakeAuthenticate: RequestHandler = (req, _res, next) => {
  const header = req.header('authorization');
  if (header === `Bearer ${ADMIN_TOKEN}`) {
    req.user = { id: 'admin-1', role: 'admin' };
  } else if (header === `Bearer ${USER_TOKEN}`) {
    req.user = { id: 'user-1', role: 'user' };
  } else {
    throw new UnauthorizedError('AUTHENTICATION_REQUIRED', 'Please sign in to continue.');
  }
  next();
};

export interface TestAppOptions {
  /** Defaults to a database that is always reachable. */
  checkDatabase?: () => Promise<void>;
  /** Folder of a built frontend to serve; omitted, the app is API-only (as in development). */
  frontendDir?: string;
  /** Sign-in rate limit; omitted, tests get a limit high enough never to interfere. */
  authRateLimit?: { windowMs: number; limit: number };
  /** Proxies in front of the app; 0 means requests come straight from clients. */
  trustProxy?: number;
}

/** The real app, wired with in-memory persistence and a fixed clock. */
export function createTestApp({
  checkDatabase = async () => {},
  frontendDir,
  authRateLimit = { windowMs: 60_000, limit: 10_000 },
  trustProxy = 0,
}: TestAppOptions = {}) {
  const eventRepository = new InMemoryEventRepository();
  const clock = new FixedClock(NOW);
  const eventService = new EventService({ eventRepository, clock });
  const userRepository = new InMemoryUserRepository();
  const authService = new AuthService({
    userRepository,
    passwordHasher: new FakePasswordHasher(),
    tokenService: new FakeTokenService(),
  });
  const bookingRepository = new InMemoryBookingRepository();
  eventRepository.linkBookings(bookingRepository);
  const bookingService = new BookingService({
    unitOfWork: new InMemoryUnitOfWork(eventRepository, bookingRepository),
    clock,
  });
  const logger = { error: vi.fn() };
  const app = createApp({
    eventService,
    authService,
    bookingService,
    authenticate: fakeAuthenticate,
    checkDatabase,
    logger,
    frontendDir,
    authRateLimit,
    trustProxy,
  });
  return { app, eventRepository, userRepository, bookingRepository, clock, logger };
}
