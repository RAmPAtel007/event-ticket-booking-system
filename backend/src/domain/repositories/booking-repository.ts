import type { Booking } from '../entities/booking';

/** Persistence contract for bookings; the PostgreSQL version lives in src/repositories. */
export interface BookingRepository {
  create(booking: Booking): Promise<void>;
  findById(id: string): Promise<Booking | undefined>;
  /** Every booking the user made, cancelled ones included, newest first. */
  findByUser(userId: string): Promise<Booking[]>;
}
