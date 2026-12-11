import express, { type Express, type RequestHandler } from 'express';
import { EventController } from './controllers/event.controller';
import type { Logger } from './infrastructure/logger';
import { createErrorHandler } from './middleware/error-handler';
import { notFoundHandler } from './middleware/not-found-handler';
import { createEventRouter } from './routes/event.routes';
import { createHealthRouter } from './routes/health.routes';
import type { EventService } from './services/event.service';

export interface AppDependencies {
  eventService: EventService;
  authenticate: RequestHandler;
  checkDatabase: () => Promise<void>;
  logger: Logger;
}

/**
 * Builds the Express app from its dependencies. Nothing here creates database
 * connections, so tests can build the same app with in-memory test doubles.
 */
export function createApp({
  eventService,
  authenticate,
  checkDatabase,
  logger,
}: AppDependencies): Express {
  const app = express();
  app.use(express.json());

  app.use('/api/health', createHealthRouter({ checkDatabase, logger }));

  app.use(
    '/api/events',
    createEventRouter({ eventController: new EventController(eventService), authenticate }),
  );

  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));
  return app;
}
