import type { Pool } from 'pg';
import { afterAll, beforeAll } from 'vitest';
import { migrate } from '../../../src/db/migrate';
import { PgBookingRepository } from '../../../src/repositories/pg-booking-repository';
import { bookingRepositoryContract } from '../../contract/booking-repository.contract';
import { seedEvent, seedUser } from '../../support/pg-seed';
import { createTestPool, deleteAllRows, describeWithDatabase } from '../../support/test-database';

describeWithDatabase('PgBookingRepository', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = createTestPool();
    await migrate(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  bookingRepositoryContract(async () => {
    await deleteAllRows(pool);
    const user = await seedUser(pool);
    const otherUser = await seedUser(pool);
    const event = await seedEvent(pool);
    return {
      repository: new PgBookingRepository(pool),
      userId: user.id,
      otherUserId: otherUser.id,
      eventId: event.id,
    };
  });
});
