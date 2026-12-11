import { Router } from 'express';
import type { Logger } from '../infrastructure/logger';

export interface HealthRouterDependencies {
  /** Resolves when the database answers; rejects otherwise. */
  checkDatabase: () => Promise<void>;
  logger: Logger;
}

/**
 * Public liveness check for uptime monitors and hosting platforms. It reports only
 * "ok" or "unavailable": the reason for a failure goes to the log, never to the caller.
 */
export function createHealthRouter({ checkDatabase, logger }: HealthRouterDependencies) {
  const router = Router();
  router.get('/', async (_req, res) => {
    try {
      await checkDatabase();
      res.json({ status: 'ok' });
    } catch (error) {
      logger.error('Health check failed', { error });
      res.status(503).json({ status: 'unavailable' });
    }
  });
  return router;
}
