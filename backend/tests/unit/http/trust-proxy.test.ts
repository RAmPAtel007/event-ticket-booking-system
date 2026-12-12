import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../support/test-app';

const WRONG = { email: 'asha@example.com', password: 'wrong horse' };

function loginFrom(app: ReturnType<typeof createTestApp>['app'], clientIp: string) {
  return request(app).post('/api/auth/login').set('X-Forwarded-For', clientIp).send(WRONG);
}

describe('behind a proxy (TRUST_PROXY)', () => {
  it("gives each visitor their own sign-in allowance, using the proxy's client address", async () => {
    const app = createTestApp({ trustProxy: 1, authRateLimit: { windowMs: 60_000, limit: 1 } }).app;

    await loginFrom(app, '203.0.113.7');
    expect((await loginFrom(app, '203.0.113.7')).status).toBe(429);

    expect((await loginFrom(app, '198.51.100.9')).status).toBe(401);
  });
});
