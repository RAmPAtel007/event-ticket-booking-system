import { describe, expect, it, vi } from 'vitest';
import { createAuthApi } from './auth-api';
import type { HttpClient } from './http-client';

const SESSION = {
  user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
  token: 'a.b.c',
};

function fakeHttp() {
  const request = vi.fn().mockResolvedValue(SESSION);
  return { http: { request } as unknown as HttpClient, request };
}

describe('createAuthApi', () => {
  it('signs in through POST /auth/login', async () => {
    const { http, request } = fakeHttp();

    const session = await createAuthApi(http).login({ email: 'asha@example.com', password: 'pw' });

    expect(session).toEqual(SESSION);
    expect(request).toHaveBeenCalledWith({
      method: 'POST',
      path: '/auth/login',
      body: { email: 'asha@example.com', password: 'pw' },
    });
  });

  it('creates an account through POST /auth/register', async () => {
    const { http, request } = fakeHttp();
    const input = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse' };

    await createAuthApi(http).register(input);

    expect(request).toHaveBeenCalledWith({ method: 'POST', path: '/auth/register', body: input });
  });
});
