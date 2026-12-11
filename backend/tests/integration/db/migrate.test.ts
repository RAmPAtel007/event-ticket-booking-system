import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { migrate } from '../../../src/db/migrate';
import { createTestPool, describeWithDatabase, dropAllTables } from '../../support/test-database';

async function tableExists(pool: Pool, name: string): Promise<boolean> {
  const result = await pool.query<{ found: string | null }>('SELECT to_regclass($1) AS found', [
    `public.${name}`,
  ]);
  return result.rows[0]?.found !== null;
}

async function recordedMigrations(pool: Pool): Promise<string[]> {
  const result = await pool.query<{ name: string }>(
    'SELECT name FROM schema_migrations ORDER BY name',
  );
  return result.rows.map((row) => row.name);
}

describeWithDatabase('migrate', () => {
  let pool: Pool;
  let scratchDir: string;

  beforeAll(() => {
    pool = createTestPool();
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    await dropAllTables(pool);
    scratchDir = await mkdtemp(path.join(tmpdir(), 'migrations-'));
  });

  afterEach(async () => {
    await rm(scratchDir, { recursive: true, force: true });
  });

  it('applies every migration, in order, to an empty database', async () => {
    const applied = await migrate(pool);

    expect(applied).toEqual([
      '001_create_users.sql',
      '002_create_events.sql',
      '003_create_bookings.sql',
    ]);
    for (const table of ['users', 'events', 'bookings']) {
      expect(await tableExists(pool, table)).toBe(true);
    }
  });

  it('records each applied migration', async () => {
    await migrate(pool);

    expect(await recordedMigrations(pool)).toEqual([
      '001_create_users.sql',
      '002_create_events.sql',
      '003_create_bookings.sql',
    ]);
  });

  it('applies nothing when run a second time', async () => {
    await migrate(pool);

    expect(await migrate(pool)).toEqual([]);
  });

  it('applies only the migrations added since the last run', async () => {
    await writeFile(path.join(scratchDir, '001_alpha.sql'), 'CREATE TABLE alpha (id INT);');
    await migrate(pool, scratchDir);
    await writeFile(path.join(scratchDir, '002_beta.sql'), 'CREATE TABLE beta (id INT);');

    expect(await migrate(pool, scratchDir)).toEqual(['002_beta.sql']);
    expect(await tableExists(pool, 'beta')).toBe(true);
  });

  it('ignores files that are not .sql', async () => {
    await writeFile(path.join(scratchDir, '001_alpha.sql'), 'CREATE TABLE alpha (id INT);');
    await writeFile(path.join(scratchDir, 'README.md'), 'Not a migration.');

    expect(await migrate(pool, scratchDir)).toEqual(['001_alpha.sql']);
  });

  it('rolls back a failing migration, names it in the error and does not record it', async () => {
    await writeFile(path.join(scratchDir, '001_alpha.sql'), 'CREATE TABLE alpha (id INT);');
    await writeFile(
      path.join(scratchDir, '002_broken.sql'),
      'CREATE TABLE beta (id INT); SELECT * FROM no_such_table;',
    );

    await expect(migrate(pool, scratchDir)).rejects.toThrow(/002_broken\.sql/);

    expect(await tableExists(pool, 'alpha')).toBe(true);
    expect(await tableExists(pool, 'beta')).toBe(false);
    expect(await recordedMigrations(pool)).toEqual(['001_alpha.sql']);
  });
});
