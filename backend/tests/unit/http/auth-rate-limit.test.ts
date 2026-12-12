import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../support/test-app';

const WRONG = { email: 'asha@example.com', password: 'wrong horse' };

function appAllowing(limit: number) {
  return createTestApp({ authRateLimit: { windowMs: 60_000, limit } }).app;
}

describe('rate limiting sign-in and register', () => {
  it('answers 429 TOO_MANY_REQUESTS once an address has used up its attempts', async () => {
    const app = appAllowing(3);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await request(app).post('/api/auth/login').send(WRONG)).status).toBe(401);
    }

    const response = await request(app).post('/api/auth/login').send(WRONG);

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(response.body.error.message).toMatch(/try again/i);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('counts register and sign-in together, so neither can be used to get around it', async () => {
    const app = appAllowing(2);
    await request(app).post('/api/auth/login').send(WRONG);
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'asha@example.com', password: 'correct horse' });

    const response = await request(app).post('/api/auth/login').send(WRONG);

    expect(response.status).toBe(429);
  });

  it('leaves the rest of the API alone', async () => {
    const app = appAllowing(1);
    await request(app).post('/api/auth/login').send(WRONG);
    await request(app).post('/api/auth/login').send(WRONG);

    expect((await request(app).get('/api/health')).status).toBe(200);
  });
});
