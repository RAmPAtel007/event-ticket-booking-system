import { describe, expect, it, vi } from 'vitest';
import { createEventsApi } from './events-api';
import type { HttpClient } from './http-client';

function fakeHttp(response: unknown) {
  const request = vi.fn().mockResolvedValue(response);
  return { http: { request } as unknown as HttpClient, request };
}

const ROCK = {
  id: 'e1',
  code: 'ROCK-2027',
  name: 'Rock Night',
  venue: 'NSCI Dome, Mumbai',
  category: 'concert',
  startsAt: '2027-02-01T14:30:00.000Z',
  priceCents: 150_000,
  seatsAvailable: 200,
};

describe('createEventsApi', () => {
  it('lists upcoming events from GET /events', async () => {
    const { http, request } = fakeHttp({ events: [ROCK] });
    const signal = new AbortController().signal;

    expect(await createEventsApi(http).listUpcoming(signal)).toEqual([ROCK]);
    expect(request).toHaveBeenCalledWith({ method: 'GET', path: '/events', signal });
  });

  it('searches through GET /events/search with the filters as query parameters', async () => {
    const { http, request } = fakeHttp({ events: [ROCK] });
    const filters = { name: 'rock', category: 'concert' as const, minPriceCents: 0 };

    expect(await createEventsApi(http).search(filters)).toEqual([ROCK]);
    expect(request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/events/search',
      query: filters,
      signal: undefined,
    });
  });

  it('books tickets through POST /events/:id/book, encoding the id', async () => {
    const booking = { id: 'b1', eventId: 'e/1', tickets: 2 };
    const { http, request } = fakeHttp({ booking });

    expect(await createEventsApi(http).book('e/1', 2)).toEqual(booking);
    expect(request).toHaveBeenCalledWith({
      method: 'POST',
      path: '/events/e%2F1/book',
      body: { tickets: 2 },
    });
  });
});
