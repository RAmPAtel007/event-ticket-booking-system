import type { TransactionalRepositories, UnitOfWork } from '../../src/domain/ports/unit-of-work';
import type { InMemoryBookingRepository } from './in-memory-booking-repository';
import type { InMemoryEventRepository } from './in-memory-event-repository';

/**
 * Behaves like a database transaction: if the work throws, every change it made to the
 * repositories is undone. Lets service tests prove "nothing changes on failure".
 */
export class InMemoryUnitOfWork implements UnitOfWork {
  constructor(
    private readonly events: InMemoryEventRepository,
    private readonly bookings: InMemoryBookingRepository,
  ) {}

  async run<T>(work: (repositories: TransactionalRepositories) => Promise<T>): Promise<T> {
    const restoreEvents = this.events.snapshot();
    const restoreBookings = this.bookings.snapshot();
    try {
      return await work({ events: this.events, bookings: this.bookings });
    } catch (error) {
      restoreEvents();
      restoreBookings();
      throw error;
    }
  }
}
