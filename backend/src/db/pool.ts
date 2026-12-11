import { Pool } from 'pg';
import type { DatabaseConfig } from '../config/env';
import type { Queryable } from './queryable';

/** The app's single connection pool. Only the composition root calls this. */
export function createPool({ url, poolMax, ssl }: DatabaseConfig): Pool {
  return new Pool({
    connectionString: url,
    max: poolMax,
    // Hosted databases need TLS; the certificate is always verified, never blindly trusted.
    ssl: ssl ? { rejectUnauthorized: true } : undefined,
  });
}

/** Resolves when the database answers a trivial query. */
export async function pingDatabase(db: Queryable): Promise<void> {
  await db.query('SELECT 1');
}
