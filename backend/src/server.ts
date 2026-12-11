import { existsSync } from 'node:fs';
import { ConfigError, loadConfig } from './config/env';
import { createContainer } from './container';
import { migrate } from './db/migrate';
import { ConsoleLogger } from './infrastructure/console-logger';

const SHUTDOWN_SIGNALS = ['SIGINT', 'SIGTERM'] as const;

/** Entry point: load settings, bring the schema up to date, then serve. */
async function start(): Promise<void> {
  // Local convenience only: hosting platforms set real environment variables.
  if (existsSync('.env')) process.loadEnvFile('.env');

  const config = loadConfig(process.env);
  const logger = new ConsoleLogger();
  const { app, pool } = createContainer(config, logger);

  try {
    const applied = await migrate(pool);
    logger.info(
      applied.length > 0
        ? `Applied migrations: ${applied.join(', ')}`
        : 'Database schema is up to date',
    );
  } catch (error) {
    await pool.end();
    throw error;
  }

  const server = app.listen(config.port, (error) => {
    if (error) {
      logger.error('Could not start the HTTP server', { error });
      void pool.end().finally(() => process.exit(1));
      return;
    }
    logger.info(`API listening on port ${config.port} (${config.nodeEnv})`);
  });

  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, () => {
      logger.info(`${signal} received: finishing open requests, then shutting down`);
      server.close(() => void pool.end());
    });
  }
}

start().catch((error: unknown) => {
  // A ConfigError message already lists every problem; anything else needs its stack.
  console.error(error instanceof ConfigError ? error.message : error);
  process.exit(1);
});
