import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../support/test-app';

describe('GET /api/health', () => {
  it('answers 200 without a sign-in token when the database is reachable', async () => {
    const { app } = createTestApp();

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('answers 503 when the database is unreachable, without exposing the cause', async () => {
    const { app } = createTestApp({
      checkDatabase: async () => {
        throw new Error('connect ECONNREFUSED 10.0.0.5:5432');
      },
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'unavailable' });
  });

  it('logs why the database check failed', async () => {
    const cause = new Error('connect ECONNREFUSED 10.0.0.5:5432');
    const { app, logger } = createTestApp({
      checkDatabase: async () => {
        throw cause;
      },
    });

    await request(app).get('/api/health');

    expect(logger.error).toHaveBeenCalledWith('Health check failed', { error: cause });
  });
});
