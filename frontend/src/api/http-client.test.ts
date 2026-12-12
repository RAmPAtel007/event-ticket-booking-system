import { describe, expect, it, vi } from 'vitest';
import { ApiError, createHttpClient, type HttpClientOptions } from './http-client';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function clientWith(fetchImpl: typeof fetch, options: Partial<HttpClientOptions> = {}) {
  return createHttpClient({ baseUrl: '/api', fetch: fetchImpl, getToken: () => null, ...options });
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('Expected the request to fail');
}

describe('createHttpClient', () => {
  it('sends JSON to the API and returns the parsed response', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(201, { ok: true }));

    const result = await clientWith(fetchMock).request({
      method: 'POST',
      path: '/auth/login',
      body: { email: 'a@example.com' },
    });

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/auth/login');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(JSON.stringify({ email: 'a@example.com' }));
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
    expect(new Headers(init?.headers).get('Accept')).toBe('application/json');
  });

  it('adds the bearer token when signed in, and no Authorization header otherwise', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(200, {}));

    await clientWith(fetchMock, { getToken: () => 'abc.def.ghi' }).request({
      method: 'GET',
      path: '/x',
    });
    await clientWith(fetchMock).request({ method: 'GET', path: '/x' });

    const headers = fetchMock.mock.calls.map(([, init]) => new Headers(init?.headers));
    expect(headers[0]?.get('Authorization')).toBe('Bearer abc.def.ghi');
    expect(headers[1]?.has('Authorization')).toBe(false);
  });

  it('encodes query parameters, skipping empty ones', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(200, {}));

    await clientWith(fetchMock).request({
      method: 'GET',
      path: '/events/search',
      query: { name: 'rock & roll', venue: undefined, category: '', minPriceCents: 0 },
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/events/search?name=rock+%26+roll&minPriceCents=0',
    );
  });

  it('passes an abort signal through, so a stale request can be cancelled', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(200, {}));
    const controller = new AbortController();

    await clientWith(fetchMock).request({ method: 'GET', path: '/x', signal: controller.signal });

    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(controller.signal);
  });

  it('rethrows a cancellation as-is rather than calling it a network error', async () => {
    const abort = new DOMException('The operation was aborted.', 'AbortError');
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(abort);

    await expect(clientWith(fetchMock).request({ method: 'GET', path: '/x' })).rejects.toBe(abort);
  });

  it('returns undefined for 204 No Content', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));

    expect(
      await clientWith(fetchMock).request({ method: 'DELETE', path: '/events/1' }),
    ).toBeUndefined();
  });

  it("turns the API's error response into an ApiError with its code and details", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(422, {
        error: {
          code: 'INSUFFICIENT_SEATS',
          message: 'Only 1 seat is available for this event.',
          details: { requested: 2, available: 1 },
        },
      }),
    );

    const error = await caught(clientWith(fetchMock).request({ method: 'POST', path: '/x' }));

    expect(error.status).toBe(422);
    expect(error.code).toBe('INSUFFICIENT_SEATS');
    expect(error.message).toBe('Only 1 seat is available for this event.');
    expect(error.details).toEqual({ requested: 2, available: 1 });
  });

  it('reports an unexpected, non-JSON error page as UNEXPECTED_RESPONSE', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 }));

    const error = await caught(clientWith(fetchMock).request({ method: 'GET', path: '/x' }));

    expect(error.status).toBe(502);
    expect(error.code).toBe('UNEXPECTED_RESPONSE');
    expect(error.message).not.toContain('<html>');
  });

  it('reports a network failure as NETWORK_ERROR', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await caught(clientWith(fetchMock).request({ method: 'GET', path: '/x' }));

    expect(error.status).toBe(0);
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toMatch(/could not reach the server/i);
  });

  it('reports an expired session when a request with a token gets 401', async () => {
    const onUnauthorized = vi.fn();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(401, {
        error: { code: 'TOKEN_EXPIRED', message: 'Your session has expired.' },
      }),
    );

    await caught(
      clientWith(fetchMock, { getToken: () => 'old.token.here', onUnauthorized }).request({
        method: 'GET',
        path: '/bookings/me',
      }),
    );

    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('does not treat a failed sign-in (401 without a token) as an expired session', async () => {
    const onUnauthorized = vi.fn();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        jsonResponse(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Wrong.' } }),
      );

    await caught(
      clientWith(fetchMock, { onUnauthorized }).request({ method: 'POST', path: '/auth/login' }),
    );

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
