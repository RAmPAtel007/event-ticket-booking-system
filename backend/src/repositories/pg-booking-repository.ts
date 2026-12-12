import type { Queryable } from '../db/queryable';
import { isUuid } from '../db/uuid';
import { Booking } from '../domain/entities/booking';
import type { BookingRepository } from '../domain/repositories/booking-repository';

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price_cents: number;
  status: string;
  booked_at: Date;
  cancelled_at: Date | null;
}

const COLUMNS = 'id, user_id, event_id, tickets, unit_price_cents, status, booked_at, cancelled_at';

/** Rebuilds the entity through Booking.create, so stored data is re-validated. */
function toBooking(row: BookingRow): Booking {
  return Booking.create({
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    unitPriceCents: row.unit_price_cents,
    bookedAt: row.booked_at,
    status: row.status,
    cancelledAt: row.cancelled_at,
  });
}

/** BookingRepository backed by PostgreSQL. Every query is parameterised. */
export class PgBookingRepository implements BookingRepository {
  constructor(private readonly db: Queryable) {}

  async create(booking: Booking): Promise<void> {
    // total_price_cents is written too, and a CHECK constraint confirms it equals
    // tickets x unit price, so the stored total can never disagree with its parts.
    await this.db.query(
      `INSERT INTO bookings (${COLUMNS}, total_price_cents)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        booking.id,
        booking.userId,
        booking.eventId,
        booking.tickets,
        booking.unitPriceCents,
        booking.status,
        booking.bookedAt,
        booking.cancelledAt,
        booking.totalPriceCents,
      ],
    );
  }

  async markCancelled(id: string, cancelledAt: Date): Promise<Booking | undefined> {
    if (!isUuid(id)) return undefined;
    // "AND status = 'confirmed'" makes this a compare-and-set: of two racing cancellations,
    // the second waits for the first's row lock, re-checks, and matches nothing.
    const result = await this.db.query<BookingRow>(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = $2
        WHERE id = $1 AND status = 'confirmed'
    RETURNING ${COLUMNS}`,
      [id, cancelledAt],
    );
    const row = result.rows[0];
    return row && toBooking(row);
  }

  async findByUser(userId: string): Promise<Booking[]> {
    if (!isUuid(userId)) return [];
    // Served by the (user_id, booked_at DESC) index.
    const result = await this.db.query<BookingRow>(
      `SELECT ${COLUMNS} FROM bookings WHERE user_id = $1 ORDER BY booked_at DESC, id DESC`,
      [userId],
    );
    return result.rows.map(toBooking);
  }

  async findById(id: string): Promise<Booking | undefined> {
    if (!isUuid(id)) return undefined;
    const result = await this.db.query<BookingRow>(
      `SELECT ${COLUMNS} FROM bookings WHERE id = $1`,
      [id],
    );
    const row = result.rows[0];
    return row && toBooking(row);
  }
}
