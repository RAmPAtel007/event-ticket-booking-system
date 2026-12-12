import type { Booking } from '../entities/booking';

/** Persistence contract for bookings; the PostgreSQL version lives in src/repositories. */
export interface BookingRepository {
  create(booking: Booking): Promise<void>;
  findById(id: string): Promise<Booking | undefined>;
  /**
   * Cancels the booking only if it is still confirmed, as one conditional update, so two
   * concurrent cancellations cannot both succeed. Returns the booking as now stored, or
   * undefined if nothing changed (unknown, or already cancelled).
   */
  markCancelled(id: string, cancelledAt: Date): Promise<Booking | undefined>;
  /** Every booking the user made, cancelled ones included, newest first. */
  findByUser(userId: string): Promise<Booking[]>;
}
