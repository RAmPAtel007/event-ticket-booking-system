import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../support/test-app';

describe('security headers', () => {
  const app = createTestApp().app;

  it("allows only the app's own scripts, styles, fonts and API calls", async () => {
    const csp = (await request(app).get('/api/health')).headers['content-security-policy'];

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain('unsafe-inline');
  });

  it('cannot be framed by another site (clickjacking)', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  it('keeps browsers on HTTPS, blocks MIME sniffing and leaks no referrer', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers['strict-transport-security']).toMatch(/max-age=\d+/);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
  });

  it('does not advertise the server technology', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('refuses request bodies larger than any real request needs (413)', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password: 'x'.repeat(20_000) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
