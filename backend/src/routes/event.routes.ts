import { type RequestHandler, Router } from 'express';
import type { BookingController } from '../controllers/booking.controller';
import type { EventController } from '../controllers/event.controller';
import { requireAdmin } from '../middleware/require-admin';

export interface EventRouterDependencies {
  eventController: EventController;
  bookingController: BookingController;
  authenticate: RequestHandler;
}

/**
 * All event routes require a signed-in user; changing events also requires an admin.
 * Booking is open to every signed-in user, admins included.
 */
export function createEventRouter({
  eventController,
  bookingController,
  authenticate,
}: EventRouterDependencies) {
  const router = Router();
  router.use(authenticate);
  router.get('/', eventController.listUpcoming);
  // Registered before any "/:id" route, so "search" is never mistaken for an event id.
  router.get('/search', eventController.search);
  router.post('/', requireAdmin, eventController.create);
  router.put('/:id', requireAdmin, eventController.update);
  router.delete('/:id', requireAdmin, eventController.remove);
  router.post('/:id/add-seats', requireAdmin, eventController.addSeats);
  router.post('/:id/book', bookingController.book);
  return router;
}
