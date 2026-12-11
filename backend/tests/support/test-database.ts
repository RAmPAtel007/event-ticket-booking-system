import { Pool } from 'pg';
import { describe } from 'vitest';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

/**
 * Database tests need a real, disposable PostgreSQL database named by TEST_DATABASE_URL
 * (CI always provides one). Without it they are reported as skipped, not silently passed.
 */
export const describeWithDatabase = describe.skipIf(!testDatabaseUrl);

export function createTestPool(): Pool {
  if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is not set.');
  return new Pool({ connectionString: testDatabaseUrl, max: 4 });
}

/** Leaves the test database completely empty, as if freshly created. */
export async function dropAllTables(pool: Pool): Promise<void> {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}

/** Deletes every row but keeps the schema, so each test starts from a clean slate. */
export async function deleteAllRows(pool: Pool): Promise<void> {
  await pool.query('TRUNCATE bookings, events, users CASCADE');
}
