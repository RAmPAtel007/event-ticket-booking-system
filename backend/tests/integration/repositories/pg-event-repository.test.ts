import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../../../src/db/migrate';
import { Booking } from '../../../src/domain/entities/booking';
import { ConflictError } from '../../../src/domain/errors';
import { PgBookingRepository } from '../../../src/repositories/pg-booking-repository';
import { PgEventRepository } from '../../../src/repositories/pg-event-repository';
import { eventRepositoryContract } from '../../contract/event-repository.contract';
import { validBookingProps } from '../../support/booking-fixtures';
import { NOW } from '../../support/event-fixtures';
import { seedEvent, seedUser } from '../../support/pg-seed';
import { createTestPool, deleteAllRows, describeWithDatabase } from '../../support/test-database';

describeWithDatabase('PgEventRepository', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = createTestPool();
    await migrate(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  eventRepositoryContract(async () => {
    await deleteAllRows(pool);
    return new PgEventRepository(pool);
  });

  describe('remove, for an event with bookings', () => {
    it.each(['confirmed', 'cancelled'])(
      'refuses an event with a %s booking as EVENT_HAS_BOOKINGS, keeping it',
      async (status) => {
        await deleteAllRows(pool);
        const user = await seedUser(pool);
        const event = await seedEvent(pool);
        const booking = Booking.create(
          validBookingProps({ id: randomUUID(), userId: user.id, eventId: event.id }),
        );
        await new PgBookingRepository(pool).create(
          status === 'cancelled' ? booking.cancel(NOW) : booking,
        );
        const repository = new PgEventRepository(pool);

        const attempt = repository.remove(event.id);

        await expect(attempt).rejects.toThrow(ConflictError);
        await expect(attempt).rejects.toMatchObject({ code: 'EVENT_HAS_BOOKINGS' });
        expect(await repository.findById(event.id)).toBeDefined();
      },
    );
  });
});
