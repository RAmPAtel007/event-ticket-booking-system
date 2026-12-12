import { type RequestHandler, Router } from 'express';
import type { BookingController } from '../controllers/booking.controller';

export interface BookingRouterDependencies {
  bookingController: BookingController;
  authenticate: RequestHandler;
}

/** A user's own bookings. Every route requires sign-in and acts only on the caller's bookings. */
export function createBookingRouter({
  bookingController,
  authenticate,
}: BookingRouterDependencies) {
  const router = Router();
  router.use(authenticate);
  router.get('/me', bookingController.listMine);
  router.post('/:id/cancel', bookingController.cancel);
  return router;
}
