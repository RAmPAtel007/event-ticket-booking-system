import type { BookingRepository } from '../repositories/booking-repository';
import type { EventRepository } from '../repositories/event-repository';

/** Repositories that all take part in the same transaction. */
export interface TransactionalRepositories {
  events: EventRepository;
  bookings: BookingRepository;
}

/**
 * Runs work as one all-or-nothing transaction. If the work throws, every change it made is
 * rolled back, so seats are never taken without a booking, or freed without a cancellation.
 */
export interface UnitOfWork {
  run<T>(work: (repositories: TransactionalRepositories) => Promise<T>): Promise<T>;
}
