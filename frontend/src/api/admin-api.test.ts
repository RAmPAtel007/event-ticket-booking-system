import { describe, expect, it, vi } from 'vitest';
import { createAdminApi } from './admin-api';
import type { HttpClient } from './http-client';

function fakeHttp(response: unknown) {
  const request = vi.fn().mockResolvedValue(response);
  return { http: { request } as unknown as HttpClient, request };
}

const DETAILS = {
  code: 'ROCK-2027',
  name: 'Rock Night',
  venue: 'NSCI Dome, Mumbai',
  category: 'concert' as const,
  startsAt: '2027-02-01T14:30:00.000Z',
  priceCents: 150_000,
};
const EVENT = { id: 'e/1', ...DETAILS, seatsAvailable: 200 };

describe('createAdminApi', () => {
  it('creates an event through POST /events', async () => {
    const { http, request } = fakeHttp({ event: EVENT });

    expect(await createAdminApi(http).createEvent({ ...DETAILS, seatsAvailable: 200 })).toEqual(
      EVENT,
    );
    expect(request).toHaveBeenCalledWith({
      method: 'POST',
      path: '/events',
      body: { ...DETAILS, seatsAvailable: 200 },
    });
  });

  it('updates the details through PUT /events/:id, encoding the id', async () => {
    const { http, request } = fakeHttp({ event: EVENT });

    await createAdminApi(http).updateEvent('e/1', DETAILS);

    expect(request).toHaveBeenCalledWith({ method: 'PUT', path: '/events/e%2F1', body: DETAILS });
  });

  it('adds seats through POST /events/:id/add-seats', async () => {
    const { http, request } = fakeHttp({ event: EVENT });

    expect(await createAdminApi(http).addSeats('e/1', 25)).toEqual(EVENT);
    expect(request).toHaveBeenCalledWith({
      method: 'POST',
      path: '/events/e%2F1/add-seats',
      body: { seats: 25 },
    });
  });

  it('deletes through DELETE /events/:id', async () => {
    const { http, request } = fakeHttp(undefined);

    await createAdminApi(http).deleteEvent('e/1');

    expect(request).toHaveBeenCalledWith({ method: 'DELETE', path: '/events/e%2F1' });
  });
});
