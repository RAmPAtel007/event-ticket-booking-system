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
  // Registered before any "/:id" route, so "search" is never mistaken for an event id.
  router.get('/search', eventController.search);
  router.post('/', requireAdmin, eventController.create);
  router.put('/:id', requireAdmin, eventController.update);
  router.delete('/:id', requireAdmin, eventController.remove);
  router.post('/:id/add-seats', requireAdmin, eventController.addSeats);
  return router;
}
