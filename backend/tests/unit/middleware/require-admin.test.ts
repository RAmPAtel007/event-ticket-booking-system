import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../../../src/domain/value-objects/user-role';
import { createErrorHandler } from '../../../src/middleware/error-handler';
import { requireAdmin } from '../../../src/middleware/require-admin';

/** Simulates what the authentication middleware leaves on the request. */
function buildApp(user?: AuthenticatedUser) {
  const app = express();
  app.use((req, _res, next) => {
    if (user) req.user = user;
    next();
  });
  app.post('/admin-only', requireAdmin, (_req, res) => res.sendStatus(204));
  app.use(createErrorHandler({ logger: { error: vi.fn() } }));
  return app;
}

describe('requireAdmin', () => {
  it('lets an admin through', async () => {
    const response = await request(buildApp({ id: 'admin-1', role: 'admin' })).post('/admin-only');

    expect(response.status).toBe(204);
  });

  it('responds 403 to a signed-in user who is not an admin', async () => {
    const response = await request(buildApp({ id: 'user-1', role: 'user' })).post('/admin-only');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ADMIN_ONLY');
  });

  it('responds 401 when nobody is signed in', async () => {
    const response = await request(buildApp()).post('/admin-only');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });
});
