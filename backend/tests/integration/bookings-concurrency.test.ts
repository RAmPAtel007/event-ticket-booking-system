import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { migrate } from '../../src/db/migrate';
import { PgUnitOfWork } from '../../src/db/pg-unit-of-work';
import type { Event } from '../../src/domain/entities/event';
import type { AuthenticatedUser } from '../../src/domain/value-objects/user-role';
import { PgBookingRepository } from '../../src/repositories/pg-booking-repository';
import { PgEventRepository } from '../../src/repositories/pg-event-repository';
import { BookingService } from '../../src/services/booking.service';
import { NOW } from '../support/event-fixtures';
import { FixedClock } from '../support/fixed-clock';
import { seedEvent, seedUser } from '../support/pg-seed';
import { deleteAllRows, describeWithDatabase } from '../support/test-database';

/**
 * Many requests at once against a real database, each on its own connection, to prove the
 * seat count can never be oversold or returned twice, whatever the timing.
 */
describeWithDatabase('bookings under concurrency', () => {
  let pool: Pool;
  let service: BookingService;
  let users: AuthenticatedUser[];

  async function storedSeats(event: Event): Promise<number | undefined> {
    return (await new PgEventRepository(pool).findById(event.id))?.seatsAvailable;
  }

  async function ticketsBooked(event: Event): Promise<number> {
    const result = await pool.query<{ total: string | null }>(
      "SELECT sum(tickets) AS total FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
      [event.id],
    );
    return Number(result.rows[0]?.total ?? 0);
  }

  /** One of the seeded users, by position. */
  function user(index: number): AuthenticatedUser {
    const found = users[index % users.length];
    if (!found) throw new Error('No users were seeded');
    return found;
  }

  function codesOf(results: PromiseSettledResult<unknown>[]): string[] {
    return results.flatMap((result) =>
      result.status === 'rejected' ? [(result.reason as { code?: string }).code ?? 'UNKNOWN'] : [],
    );
  }

  beforeAll(async () => {
    pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 10 });
    await migrate(pool);
    service = new BookingService({
      unitOfWork: new PgUnitOfWork(pool),
      clock: new FixedClock(NOW),
    });
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    await deleteAllRows(pool);
    users = [];
    for (let i = 0; i < 4; i += 1) {
      users.push({ id: (await seedUser(pool)).id, role: 'user' });
    }
  });

  it('sells exactly the last 5 seats to 20 simultaneous one-ticket requests', async () => {
    const event = await seedEvent(pool, { seatsAvailable: 5 });

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, (_, i) => service.bookTickets(user(i), event.id, 1)),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(5);
    expect(codesOf(results)).toEqual(Array(15).fill('INSUFFICIENT_SEATS'));
    expect(await storedSeats(event)).toBe(0);
    expect(await ticketsBooked(event)).toBe(5);
  });

  it('never oversells when simultaneous requests ask for several seats each', async () => {
    const event = await seedEvent(pool, { seatsAvailable: 10 });

    const results = await Promise.allSettled(
      [4, 4, 4, 4, 3, 3].map((tickets, i) => service.bookTickets(user(i), event.id, tickets)),
    );

    const booked = await ticketsBooked(event);
    expect(booked).toBeLessThanOrEqual(10);
    expect(await storedSeats(event)).toBe(10 - booked);
    expect(codesOf(results).every((code) => code === 'INSUFFICIENT_SEATS')).toBe(true);
  });

  it('returns the seats exactly once when the same booking is cancelled 10 times at once', async () => {
    const event = await seedEvent(pool, { seatsAvailable: 10 });
    const owner = user(0);
    const booking = await service.bookTickets(owner, event.id, 4);

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => service.cancelBooking(owner, booking.id)),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(codesOf(results)).toEqual(Array(9).fill('BOOKING_ALREADY_CANCELLED'));
    expect(await storedSeats(event)).toBe(10);
    expect((await new PgBookingRepository(pool).findById(booking.id))?.status).toBe('cancelled');
  });
});
