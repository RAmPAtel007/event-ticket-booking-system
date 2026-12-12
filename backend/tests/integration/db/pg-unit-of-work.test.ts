import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { migrate } from '../../../src/db/migrate';
import { PgUnitOfWork } from '../../../src/db/pg-unit-of-work';
import { Booking } from '../../../src/domain/entities/booking';
import type { Event } from '../../../src/domain/entities/event';
import type { User } from '../../../src/domain/entities/user';
import { PgBookingRepository } from '../../../src/repositories/pg-booking-repository';
import { PgEventRepository } from '../../../src/repositories/pg-event-repository';
import { validBookingProps } from '../../support/booking-fixtures';
import { NOW } from '../../support/event-fixtures';
import { seedEvent, seedUser } from '../../support/pg-seed';
import { createTestPool, deleteAllRows, describeWithDatabase } from '../../support/test-database';

describeWithDatabase('PgUnitOfWork', () => {
  let pool: Pool;
  let user: User;
  let event: Event;

  function bookingFor(tickets: number): Booking {
    return Booking.create(
      validBookingProps({ id: randomUUID(), userId: user.id, eventId: event.id, tickets }),
    );
  }

  async function storedSeats(): Promise<number | undefined> {
    return (await new PgEventRepository(pool).findById(event.id))?.seatsAvailable;
  }

  beforeAll(async () => {
    pool = createTestPool();
    await migrate(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    await deleteAllRows(pool);
    user = await seedUser(pool);
    event = await seedEvent(pool, { seatsAvailable: 10 });
  });

  it('commits every change when the work succeeds, and returns its result', async () => {
    const booking = bookingFor(4);

    const result = await new PgUnitOfWork(pool).run(async ({ events, bookings }) => {
      await events.reserveSeats(event.id, 4, NOW);
      await bookings.create(booking);
      return 'done';
    });

    expect(result).toBe('done');
    expect(await storedSeats()).toBe(6);
    expect(await new PgBookingRepository(pool).findById(booking.id)).toBeDefined();
  });

  it('rolls back every change when the work throws, and rethrows the error', async () => {
    const booking = bookingFor(4);
    const failure = new Error('something broke after the writes');

    const attempt = new PgUnitOfWork(pool).run(async ({ events, bookings }) => {
      await events.reserveSeats(event.id, 4, NOW);
      await bookings.create(booking);
      throw failure;
    });

    await expect(attempt).rejects.toBe(failure);
    expect(await storedSeats()).toBe(10);
    expect(await new PgBookingRepository(pool).findById(booking.id)).toBeUndefined();
  });

  it('rolls back when the database itself refuses a write', async () => {
    const attempt = new PgUnitOfWork(pool).run(async ({ events, bookings }) => {
      await events.reserveSeats(event.id, 4, NOW);
      // Refused by the foreign key: no such user.
      await bookings.create(
        Booking.create(
          validBookingProps({ id: randomUUID(), userId: randomUUID(), eventId: event.id }),
        ),
      );
    });

    await expect(attempt).rejects.toThrow();
    expect(await storedSeats()).toBe(10);
  });

  it('hands its connection back to the pool whether the work succeeds or fails', async () => {
    const singleConnection = new Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 1 });
    const unitOfWork = new PgUnitOfWork(singleConnection);
    try {
      await unitOfWork
        .run(async () => {
          throw new Error('fail');
        })
        .catch(() => {});

      // With one connection, this would wait forever if the first run had kept it.
      await expect(unitOfWork.run(async () => 'second run')).resolves.toBe('second run');
      expect(singleConnection.idleCount).toBe(singleConnection.totalCount);
    } finally {
      await singleConnection.end();
    }
  });
});
