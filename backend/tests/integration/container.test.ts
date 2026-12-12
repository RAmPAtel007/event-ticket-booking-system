import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { loadConfig } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { migrate } from '../../src/db/migrate';
import { deleteAllRows, describeWithDatabase } from '../support/test-database';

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
    await deleteAllRows(pool);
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

  it('lets a new account register, sign in and use its token on protected routes', async () => {
    const account = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse' };
    const registered = await request(app).post('/api/auth/register').send(account);
    expect(registered.status).toBe(201);

    const signedIn = await request(app)
      .post('/api/auth/login')
      .send({ email: account.email, password: account.password });
    expect(signedIn.status).toBe(200);

    const events = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${signedIn.body.token}`);
    expect(events.status).toBe(200);
    expect(events.body).toEqual({ events: [] });
  });

  it('refuses admin-only routes to an ordinary account', async () => {
    const registered = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ravi', email: 'ravi@example.com', password: 'correct horse' });

    const response = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/add-seats')
      .set('Authorization', `Bearer ${registered.body.token}`)
      .send({ seats: 5 });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ADMIN_ONLY');
  });

  it('answers unknown routes with the standard 404 error', async () => {
    const response = await request(app).get('/api/nope');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
