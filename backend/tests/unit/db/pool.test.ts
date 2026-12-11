import { afterEach, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool } from '../../../src/db/pool';

const URL = 'postgres://app:pw@localhost:5432/event_booking';

describe('createPool', () => {
  let pool: Pool | undefined;

  afterEach(async () => {
    await pool?.end();
  });

  it('connects to the configured database with the configured pool size', () => {
    pool = createPool({ url: URL, poolMax: 7, ssl: false });

    expect(pool.options.connectionString).toBe(URL);
    expect(pool.options.max).toBe(7);
    expect(pool.options.ssl).toBeFalsy();
  });

  it('requires a verified certificate when SSL is on', () => {
    pool = createPool({ url: URL, poolMax: 7, ssl: true });

    expect(pool.options.ssl).toEqual({ rejectUnauthorized: true });
  });
});
