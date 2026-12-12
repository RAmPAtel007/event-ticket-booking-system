import { existsSync } from 'node:fs';
import { ConfigError, loadConfig } from '../config/env';
import { createContainer } from '../container';
import { migrate } from '../db/migrate';
import { DomainError } from '../domain/errors';
import { ConsoleLogger } from '../infrastructure/console-logger';
import { readAdminInput } from './admin-input';

/**
 * Creates an administrator account:
 *   ADMIN_NAME="Site Admin" ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=... npm run create-admin
 * Uses the same database settings as the server (DATABASE_URL etc., or .env).
 */
async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');

  const input = readAdminInput(process.env);
  const config = loadConfig(process.env);
  const logger = new ConsoleLogger();
  const { pool, authService } = createContainer(config, logger);

  try {
    await migrate(pool);
    const admin = await authService.createAdmin(input);
    logger.info(`Created admin account for ${admin.email.value} (id ${admin.id}).`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  // Expected problems get a plain message; anything else keeps its stack for debugging.
  const expected = error instanceof ConfigError || error instanceof DomainError;
  console.error(expected ? `Could not create the admin: ${(error as Error).message}` : error);
  process.exit(1);
});
