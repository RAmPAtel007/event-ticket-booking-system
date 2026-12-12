import { Booking, isCancellable, requireTicketCount } from '../domain/entities/booking';
import type { Event } from '../domain/entities/event';
import {
  bookingAlreadyCancelled,
  bookingNotFound,
  BusinessRuleError,
  eventAlreadyStarted,
  eventNotFound,
} from '../domain/errors';
import type { Clock } from '../domain/ports/clock';
import type { UnitOfWork } from '../domain/ports/unit-of-work';
import type { EventRepository } from '../domain/repositories/event-repository';
import type { AuthenticatedUser } from '../domain/value-objects/user-role';

export interface BookingServiceDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  generateId?: () => string;
}

/** A booking as its owner sees it: with its event, and whether it can still be cancelled. */
export interface MyBooking {
  booking: Booking;
  event: Event;
  canCancel: boolean;
}

function insufficientSeats(requested: number, available: number): BusinessRuleError {
  const message =
    available === 0
      ? 'This event is sold out.'
      : `Only ${available} ${available === 1 ? 'seat is' : 'seats are'} available for this event.`;
  return new BusinessRuleError('INSUFFICIENT_SEATS', message, {
    details: { requested, available },
  });
}

/**
 * The foreign key keeps an event as long as it has bookings, so this means corrupted data:
 * a plain Error, which the error handler logs and answers with a generic 500.
 */
function missingEvent(booking: Booking): Error {
  return new Error(`Booking ${booking.id} refers to missing event ${booking.eventId}`);
}

/**
 * Called only after an atomic reservation was refused, to tell the user why.
 * Runs inside the same transaction, so it sees the state the reservation saw.
 */
async function whyNoSeats(
  events: EventRepository,
  eventId: string,
  tickets: number,
  now: Date,
): Promise<Error> {
  const event: Event | undefined = await events.findById(eventId);
  if (!event) return eventNotFound(eventId);
  if (event.hasStarted(now)) return eventAlreadyStarted();
  return insufficientSeats(tickets, event.seatsAvailable);
}

/** Booking and cancelling tickets. Every seat change happens inside one transaction. */
export class BookingService {
  private readonly unitOfWork: UnitOfWork;
  private readonly clock: Clock;
  private readonly generateId: () => string;

  constructor({
    unitOfWork,
    clock,
    generateId = () => crypto.randomUUID(),
  }: BookingServiceDependencies) {
    this.unitOfWork = unitOfWork;
    this.clock = clock;
    this.generateId = generateId;
  }

  /**
   * Takes the seats and records the booking together, or does neither. The seat check and
   * the decrement are one atomic step, so concurrent bookings can never oversell an event.
   */
  async bookTickets(user: AuthenticatedUser, eventId: string, tickets: number): Promise<Booking> {
    requireTicketCount(tickets);
    const now = this.clock.now();

    return this.unitOfWork.run(async ({ events, bookings }) => {
      const reserved = await events.reserveSeats(eventId, tickets, now);
      if (!reserved) throw await whyNoSeats(events, eventId, tickets, now);

      const booking = Booking.create({
        id: this.generateId(),
        userId: user.id,
        eventId,
        tickets,
        // Read from the row the reservation just updated, so the price and seats agree.
        unitPriceCents: reserved.priceCents,
        bookedAt: now,
        status: 'confirmed',
        cancelledAt: null,
      });
      await bookings.create(booking);
      return booking;
    });
  }

  /** The user's own bookings only, newest first. Read in one transaction for a consistent view. */
  async listMyBookings(user: AuthenticatedUser): Promise<MyBooking[]> {
    const now = this.clock.now();
    return this.unitOfWork.run(async ({ events, bookings }) => {
      const mine = await bookings.findByUser(user.id);
      const eventIds = [...new Set(mine.map((booking) => booking.eventId))];
      const eventsById = new Map((await events.findByIds(eventIds)).map((e) => [e.id, e]));

      return mine.map((booking) => {
        const event = eventsById.get(booking.eventId);
        if (!event) throw missingEvent(booking);
        return { booking, event, canCancel: isCancellable(booking, event, now) };
      });
    });
  }

  /**
   * Cancels the caller's own booking and gives its seats back, together or not at all.
   * Anyone else's booking is reported as not found, so booking ids cannot be probed.
   */
  async cancelBooking(user: AuthenticatedUser, bookingId: string): Promise<Booking> {
    const now = this.clock.now();
    return this.unitOfWork.run(async ({ events, bookings }) => {
      const booking = await bookings.findById(bookingId);
      if (!booking?.isOwnedBy(user.id)) throw bookingNotFound();
      // The entity's own rule: refuses a booking that is already cancelled.
      booking.cancel(now);

      const event = await events.findById(booking.eventId);
      if (!event) throw missingEvent(booking);
      if (event.hasStarted(now)) throw eventAlreadyStarted();

      // Conditional update: if a concurrent request cancelled first, nothing changes here
      // and no seats are returned a second time.
      const cancelled = await bookings.markCancelled(booking.id, now);
      if (!cancelled) throw bookingAlreadyCancelled();

      await events.addSeats(booking.eventId, booking.tickets);
      return cancelled;
    });
  }
}
