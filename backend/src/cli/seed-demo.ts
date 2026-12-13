import { existsSync } from 'node:fs';
import { ConfigError, loadConfig } from '../config/env';
import { createContainer } from '../container';
import { migrate } from '../db/migrate';
import { DomainError } from '../domain/errors';
import { ConsoleLogger } from '../infrastructure/console-logger';
import type { AuthService, RegisterInput } from '../services/auth.service';
import type { EventService } from '../services/event.service';
import { DEMO_ADMIN, DEMO_USER, demoEvents } from './demo-data';

/**
 * Fills a demo deployment with the accounts and events described in demo-data.ts:
 *
 *   npm run seed-demo
 *
 * Uses the same database settings as the server (DATABASE_URL etc., or .env).
 * Safe to run twice: anything already there is left exactly as it is, so bookings
 * made by visitors survive a re-run.
 */

/** Runs `attempt`, treating one expected conflict as "already seeded". */
async function unlessPresent(
  conflictCode: string,
  attempt: () => Promise<unknown>,
): Promise<boolean> {
  try {
    await attempt();
    return true;
  } catch (error) {
    if (error instanceof DomainError && error.code === conflictCode) return false;
    throw error;
  }
}

async function seedAccount(
  authService: AuthService,
  account: RegisterInput,
  { admin }: { admin: boolean },
  logger: ConsoleLogger,
): Promise<void> {
  const created = await unlessPresent('EMAIL_TAKEN', () =>
    admin ? authService.createAdmin(account) : authService.register(account),
  );
  const role = admin ? 'admin' : 'visitor';
  logger.info(created ? `Created the demo ${role} ${account.email}.` : `${role} already present.`);
}

async function seedEvents(eventService: EventService, logger: ConsoleLogger): Promise<void> {
  let created = 0;
  for (const event of demoEvents(new Date())) {
    if (await unlessPresent('EVENT_CODE_TAKEN', () => eventService.createEvent(event))) created++;
  }
  logger.info(`Created ${created} event(s); the rest were already there.`);
}

async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');

  const config = loadConfig(process.env);
  const logger = new ConsoleLogger();
  const { pool, authService, eventService } = createContainer(config, logger);

  try {
    await migrate(pool);
    await seedAccount(authService, DEMO_ADMIN, { admin: true }, logger);
    await seedAccount(authService, DEMO_USER, { admin: false }, logger);
    await seedEvents(eventService, logger);
    logger.info('Demo data is ready. The credentials are in the README.');
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  // Expected problems get a plain message; anything else keeps its stack for debugging.
  const expected = error instanceof ConfigError || error instanceof DomainError;
  console.error(expected ? `Could not seed the demo data: ${(error as Error).message}` : error);
  process.exit(1);
});
