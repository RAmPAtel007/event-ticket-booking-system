import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Pool, PoolClient } from 'pg';

export const DEFAULT_MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/** Any fixed number works: it only has to be the same for every process running migrations. */
const MIGRATION_LOCK_ID = 727_001;

async function pendingMigrations(client: PoolClient, migrationsDir: string): Promise<string[]> {
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();
  const result = await client.query<{ name: string }>('SELECT name FROM schema_migrations');
  const applied = new Set(result.rows.map((row) => row.name));
  return files.filter((file) => !applied.has(file));
}

async function applyMigration(client: PoolClient, migrationsDir: string, name: string) {
  const sql = await readFile(path.join(migrationsDir, name), 'utf8');
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Migration ${name} failed: ${reason}`, { cause: error });
  }
}

/**
 * Applies, in file-name order, every .sql migration not yet recorded in schema_migrations.
 * Each migration runs in its own transaction, so a failure leaves no half-applied changes.
 * An advisory lock stops two processes (e.g. two app instances starting) from racing.
 * Returns the names of the migrations applied by this run.
 */
export async function migrate(
  pool: Pool,
  migrationsDir: string = DEFAULT_MIGRATIONS_DIR,
): Promise<string[]> {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_ID]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       TEXT        PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);

    const pending = await pendingMigrations(client, migrationsDir);
    for (const name of pending) {
      await applyMigration(client, migrationsDir, name);
    }
    return pending;
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_ID]).catch(() => {});
    client.release();
  }
}
