import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { loadConfig } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { migrate } from '../../src/db/migrate';
import { describeWithDatabase } from '../support/test-database';

/** The production wiring, pointed at the test database. */
describeWithDatabase('createContainer', () => {
  let app: Express;
  let pool: Pool;

  beforeAll(async () => {
    const config = loadConfig({
      DATABASE_URL: process.env.TEST_DATABASE_URL,
      JWT_SECRET: 'a-test-secret-that-is-long-enough-123',
      DB_POOL_MAX: '2',
    });
    ({ app, pool } = createContainer(config, { error: vi.fn() }));
    await migrate(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('serves a healthy /api/health backed by the real database', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('protects the event routes', async () => {
    const response = await request(app).get('/api/events');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('answers unknown routes with the standard 404 error', async () => {
    const response = await request(app).get('/api/nope');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
