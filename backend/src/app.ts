import express, { type Express, type RequestHandler } from 'express';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import type { Logger } from './infrastructure/logger';
import {
  createAuthRateLimit,
  DEFAULT_AUTH_RATE_LIMIT,
  type RateLimitSettings,
} from './middleware/auth-rate-limit';
import { createErrorHandler } from './middleware/error-handler';
import { notFoundHandler } from './middleware/not-found-handler';
import { securityHeaders } from './middleware/security-headers';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { createFrontendRouter } from './routes/frontend.routes';
import { createHealthRouter } from './routes/health.routes';
import type { AuthService } from './services/auth.service';
import type { BookingService } from './services/booking.service';
import type { EventService } from './services/event.service';

export interface AppDependencies {
  eventService: EventService;
  authService: AuthService;
  bookingService: BookingService;
  authenticate: RequestHandler;
  checkDatabase: () => Promise<void>;
  logger: Logger;
  /** Built frontend to serve from the same origin (production); omitted, API only. */
  frontendDir?: string;
  /** Requests allowed per window to sign-in and register, per client IP. */
  authRateLimit?: RateLimitSettings;
  /** Proxies in front of the app, so req.ip (and the rate limit) sees the real client. */
  trustProxy?: number;
}

/**
 * Builds the Express app from its dependencies. Nothing here creates database
 * connections, so tests can build the same app with in-memory test doubles.
 */
export function createApp({
  eventService,
  authService,
  bookingService,
  authenticate,
  checkDatabase,
  logger,
  frontendDir,
  authRateLimit = DEFAULT_AUTH_RATE_LIMIT,
  trustProxy = 0,
}: AppDependencies): Express {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.disable('x-powered-by');
  app.use(securityHeaders);
  // Real requests are a few hundred bytes; anything far larger is refused early (413).
  app.use(express.json({ limit: '10kb' }));

  const bookingController = new BookingController(bookingService);

  app.use('/api/health', createHealthRouter({ checkDatabase, logger }));
  app.use(
    '/api/auth',
    createAuthRateLimit(authRateLimit),
    createAuthRouter(new AuthController(authService)),
  );
  app.use(
    '/api/events',
    createEventRouter({
      eventController: new EventController(eventService),
      bookingController,
      authenticate,
    }),
  );

  app.use('/api/bookings', createBookingRouter({ bookingController, authenticate }));

  if (frontendDir) app.use(createFrontendRouter(frontendDir));

  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));
  return app;
}
