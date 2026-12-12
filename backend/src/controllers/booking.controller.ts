import type { Request, RequestHandler } from 'express';
import { UnauthorizedError } from '../domain/errors';
import type { AuthenticatedUser } from '../domain/value-objects/user-role';
import type { BookingService } from '../services/booking.service';
import { toBookingResponse, toMyBookingResponse } from './booking.presenter';
import { bookTicketsSchema } from './schemas/booking.schemas';

/** The signed-in user. Routes using this controller always run authenticate first. */
function currentUser(req: Request): AuthenticatedUser {
  if (!req.user) {
    throw new UnauthorizedError('AUTHENTICATION_REQUIRED', 'Please sign in to continue.');
  }
  return req.user;
}

/** Thin HTTP adapter for booking tickets. */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book: RequestHandler<{ id: string }> = async (req, res) => {
    const { tickets } = bookTicketsSchema.parse(req.body);
    const booking = await this.bookingService.bookTickets(currentUser(req), req.params.id, tickets);
    res
      .status(201)
      .location(`/api/bookings/${booking.id}`)
      .json({ booking: toBookingResponse(booking) });
  };

  cancel: RequestHandler<{ id: string }> = async (req, res) => {
    const booking = await this.bookingService.cancelBooking(currentUser(req), req.params.id);
    res.json({ booking: toBookingResponse(booking) });
  };

  listMine: RequestHandler = async (req, res) => {
    const mine = await this.bookingService.listMyBookings(currentUser(req));
    res.json({ bookings: mine.map(toMyBookingResponse) });
  };
}
