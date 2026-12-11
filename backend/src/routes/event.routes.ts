import { type RequestHandler, Router } from 'express';
import type { EventController } from '../controllers/event.controller';
import { requireAdmin } from '../middleware/require-admin';

export interface EventRouterDependencies {
  eventController: EventController;
  authenticate: RequestHandler;
}

/** All event routes require a signed-in user; changing events also requires an admin. */
export function createEventRouter({ eventController, authenticate }: EventRouterDependencies) {
  const router = Router();
  router.use(authenticate);
  router.get('/', eventController.listUpcoming);
  router.post('/', requireAdmin, eventController.create);
  return router;
}
