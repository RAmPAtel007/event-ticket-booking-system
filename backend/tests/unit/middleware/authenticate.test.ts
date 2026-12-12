import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { UnauthorizedError } from '../../../src/domain/errors';
import type { TokenService } from '../../../src/domain/ports/token-service';
import { createAuthenticate } from '../../../src/middleware/authenticate';
import { createErrorHandler } from '../../../src/middleware/error-handler';
import { FakeTokenService } from '../../support/fake-security';

/** A tiny app whose only route echoes who the middleware says is signed in. */
function appWith(tokenService: TokenService) {
  const app = express();
  app.get('/whoami', createAuthenticate(tokenService), (req, res) => {
    res.json(req.user);
  });
  app.use(createErrorHandler({ logger: { error: vi.fn() } }));
  return app;
}

describe('authenticate', () => {
  const app = appWith(new FakeTokenService());

  it('signs in the user named by a valid bearer token', async () => {
    const response = await request(app)
      .get('/whoami')
      .set('Authorization', 'Bearer token:user-7:admin');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: 'user-7', role: 'admin' });
  });

  it('accepts the "Bearer" scheme in any letter case, as RFC 6750 allows', async () => {
    const response = await request(app)
      .get('/whoami')
      .set('Authorization', 'bearer token:user-7:user');

    expect(response.status).toBe(200);
  });

  it.each([
    ['no Authorization header', undefined],
    ['another scheme', 'Basic dXNlcjpwYXNz'],
    ['an empty bearer token', 'Bearer '],
    ['a bare token without a scheme', 'token:user-7:user'],
  ])('responds 401 AUTHENTICATION_REQUIRED for %s', async (_label, header) => {
    const call = request(app).get('/whoami');
    const response = await (header === undefined ? call : call.set('Authorization', header));

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('responds 401 with the token service error for a bad token', async () => {
    const response = await request(app).get('/whoami').set('Authorization', 'Bearer forged');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('passes on TOKEN_EXPIRED, so the client knows to sign in again', async () => {
    const expiring: TokenService = {
      issue: () => 'unused',
      verify: () => {
        throw new UnauthorizedError('TOKEN_EXPIRED', 'Your session has expired.');
      },
    };

    const response = await request(appWith(expiring))
      .get('/whoami')
      .set('Authorization', 'Bearer old-token');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('TOKEN_EXPIRED');
  });
});
