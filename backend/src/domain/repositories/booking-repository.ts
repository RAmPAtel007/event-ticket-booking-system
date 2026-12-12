import type { Booking } from '../entities/booking';

/** Persistence contract for bookings; the PostgreSQL version lives in src/repositories. */
export interface BookingRepository {
  create(booking: Booking): Promise<void>;
  findById(id: string): Promise<Booking | undefined>;
}
