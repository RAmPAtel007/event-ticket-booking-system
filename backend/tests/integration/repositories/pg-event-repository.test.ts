import type { Pool } from 'pg';
import { afterAll, beforeAll } from 'vitest';
import { migrate } from '../../../src/db/migrate';
import { PgEventRepository } from '../../../src/repositories/pg-event-repository';
import { eventRepositoryContract } from '../../contract/event-repository.contract';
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
});
