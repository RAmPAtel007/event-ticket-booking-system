import { ConflictError, ValidationError } from '../errors';
import type { Event } from './event';

export const BOOKING_STATUSES = ['confirmed', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** The largest amount the database column (PostgreSQL INTEGER) can hold. */
export const MAX_BOOKING_TOTAL_CENTS = 2_147_483_647;

/** Raw input, as it arrives from the booking service or a database row. */
export interface CreateBookingProps {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  /** Price per ticket at the moment of booking; later price changes never affect it. */
  unitPriceCents: number;
  bookedAt: Date;
  status: string;
  cancelledAt: Date | null;
}

interface BookingState {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceCents: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
}

function invalidState(message: string): ValidationError {
  return new ValidationError('INVALID_BOOKING_STATE', message);
}

/** Exported so a booking can be refused before any seat is touched. */
export function requireTicketCount(tickets: number): number {
  if (!Number.isSafeInteger(tickets) || tickets < 1) {
    throw new ValidationError(
      'INVALID_TICKET_COUNT',
      'Tickets must be a whole number of at least 1.',
      { details: { tickets } },
    );
  }
  return tickets;
}

function requireUnitPrice(cents: number): number {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new ValidationError(
      'INVALID_PRICE',
      'Price must be a whole, non-negative amount in cents.',
    );
  }
  return cents;
}

function requireStoredTotal(tickets: number, unitPriceCents: number): void {
  if (tickets * unitPriceCents > MAX_BOOKING_TOTAL_CENTS) {
    throw new ValidationError(
      'BOOKING_TOTAL_TOO_LARGE',
      'This booking is too large. Please book fewer tickets at a time.',
    );
  }
}

function requireValidTime(time: Date): Date {
  if (Number.isNaN(time.getTime())) {
    throw new ValidationError(
      'INVALID_BOOKING_TIME',
      'Booking time must be a valid date and time.',
    );
  }
  return new Date(time);
}

function requireStatus(status: string): BookingStatus {
  const known = BOOKING_STATUSES.find((value) => value === status);
  if (!known) throw invalidState(`Status must be one of: ${BOOKING_STATUSES.join(', ')}.`);
  return known;
}

/** A cancellation time exists exactly when the booking is cancelled, and never precedes it. */
function requireConsistentCancellation(
  status: BookingStatus,
  cancelledAt: Date | null,
  bookedAt: Date,
): Date | null {
  if (status === 'confirmed') {
    if (cancelledAt !== null) throw invalidState('A confirmed booking has no cancellation time.');
    return null;
  }
  if (cancelledAt === null) throw invalidState('A cancelled booking needs a cancellation time.');
  const time = requireValidTime(cancelledAt);
  if (time.getTime() < bookedAt.getTime()) {
    throw invalidState('A booking cannot be cancelled before it was made.');
  }
  return time;
}

/**
 * Tickets a user holds for an event. Instances are always valid and never change:
 * cancelling returns a new, cancelled booking.
 */
export class Booking {
  private constructor(private readonly state: BookingState) {}

  static create(props: CreateBookingProps): Booking {
    const tickets = requireTicketCount(props.tickets);
    const unitPriceCents = requireUnitPrice(props.unitPriceCents);
    requireStoredTotal(tickets, unitPriceCents);
    const bookedAt = requireValidTime(props.bookedAt);
    const status = requireStatus(props.status);

    return new Booking({
      id: props.id,
      userId: props.userId,
      eventId: props.eventId,
      tickets,
      unitPriceCents,
      bookedAt,
      status,
      cancelledAt: requireConsistentCancellation(status, props.cancelledAt, bookedAt),
    });
  }

  get id(): string {
    return this.state.id;
  }

  get userId(): string {
    return this.state.userId;
  }

  get eventId(): string {
    return this.state.eventId;
  }

  get tickets(): number {
    return this.state.tickets;
  }

  get unitPriceCents(): number {
    return this.state.unitPriceCents;
  }

  /** Derived, never stored separately in memory, so it cannot disagree with its parts. */
  get totalPriceCents(): number {
    return this.state.tickets * this.state.unitPriceCents;
  }

  get bookedAt(): Date {
    return new Date(this.state.bookedAt);
  }

  get status(): BookingStatus {
    return this.state.status;
  }

  get cancelledAt(): Date | null {
    return this.state.cancelledAt && new Date(this.state.cancelledAt);
  }

  isCancelled(): boolean {
    return this.state.status === 'cancelled';
  }

  isOwnedBy(userId: string): boolean {
    return this.state.userId === userId;
  }

  cancel(now: Date): Booking {
    if (this.isCancelled()) {
      throw new ConflictError('BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled.');
    }
    return Booking.create({ ...this.state, status: 'cancelled', cancelledAt: now });
  }
}

/** A booking can be cancelled while it is confirmed and its event has not started. */
export function isCancellable(booking: Booking, event: Event, now: Date): boolean {
  return !booking.isCancelled() && !event.hasStarted(now);
}
