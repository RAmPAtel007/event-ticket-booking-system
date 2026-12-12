import { describe, expect, it, vi } from 'vitest';
import { createBookingsApi } from './bookings-api';
import type { HttpClient } from './http-client';

function fakeHttp(response: unknown) {
  const request = vi.fn().mockResolvedValue(response);
  return { http: { request } as unknown as HttpClient, request };
}

describe('createBookingsApi', () => {
  it("lists the signed-in user's bookings from GET /bookings/me", async () => {
    const mine = [{ id: 'b1', canCancel: true, event: { id: 'e1', name: 'Hamlet' } }];
    const { http, request } = fakeHttp({ bookings: mine });
    const signal = new AbortController().signal;

    expect(await createBookingsApi(http).listMine(signal)).toEqual(mine);
    expect(request).toHaveBeenCalledWith({ method: 'GET', path: '/bookings/me', signal });
  });

  it('cancels through POST /bookings/:id/cancel, encoding the id', async () => {
    const booking = { id: 'b/1', status: 'cancelled' };
    const { http, request } = fakeHttp({ booking });

    expect(await createBookingsApi(http).cancel('b/1')).toEqual(booking);
    expect(request).toHaveBeenCalledWith({ method: 'POST', path: '/bookings/b%2F1/cancel' });
  });
});
