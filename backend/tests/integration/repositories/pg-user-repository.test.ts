import type { Pool } from 'pg';
import { afterAll, beforeAll } from 'vitest';
import { migrate } from '../../../src/db/migrate';
import { PgUserRepository } from '../../../src/repositories/pg-user-repository';
import { userRepositoryContract } from '../../contract/user-repository.contract';
import { createTestPool, deleteAllRows, describeWithDatabase } from '../../support/test-database';

describeWithDatabase('PgUserRepository', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = createTestPool();
    await migrate(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  userRepositoryContract(async () => {
    await deleteAllRows(pool);
    return new PgUserRepository(pool);
  });
});
