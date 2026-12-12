import type { Booking } from '../../src/domain/entities/booking';
import type { BookingRepository } from '../../src/domain/repositories/booking-repository';

/** Test double for BookingRepository: same behaviour, stored in memory. */
export class InMemoryBookingRepository implements BookingRepository {
  private bookings = new Map<string, Booking>();

  async create(booking: Booking): Promise<void> {
    this.bookings.set(booking.id, booking);
  }

  async findById(id: string): Promise<Booking | undefined> {
    return this.bookings.get(id);
  }

  async findByUser(userId: string): Promise<Booking[]> {
    return this.all()
      .filter((booking) => booking.isOwnedBy(userId))
      .sort(
        (a, b) =>
          b.bookedAt.getTime() - a.bookedAt.getTime() || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
      );
  }

  /** Test helper: everything currently stored. */
  all(): Booking[] {
    return [...this.bookings.values()];
  }

  /** Lets InMemoryUnitOfWork undo a failed transaction. */
  snapshot(): () => void {
    const saved = new Map(this.bookings);
    return () => {
      this.bookings = saved;
    };
  }
}
