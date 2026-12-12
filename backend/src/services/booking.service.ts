import { Booking, requireTicketCount } from '../domain/entities/booking';
import type { Event } from '../domain/entities/event';
import { BusinessRuleError, eventAlreadyStarted, eventNotFound } from '../domain/errors';
import type { Clock } from '../domain/ports/clock';
import type { UnitOfWork } from '../domain/ports/unit-of-work';
import type { EventRepository } from '../domain/repositories/event-repository';
import type { AuthenticatedUser } from '../domain/value-objects/user-role';

export interface BookingServiceDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  generateId?: () => string;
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
}
