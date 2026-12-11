import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { daysFromNow, validEventProps } from '../../support/event-fixtures';
import type { InMemoryEventRepository } from '../../support/in-memory-event-repository';
import { asUser, createTestApp } from '../../support/test-app';

describe('GET /api/events', () => {
  let app: ReturnType<typeof createTestApp>['app'];
  let eventRepository: InMemoryEventRepository;

  beforeEach(() => {
    ({ app, eventRepository } = createTestApp());
  });

  async function storeEvent(code: string, startsAt: Date) {
    await eventRepository.create(Event.create(validEventProps({ id: code, code, startsAt })));
  }

  it('lists upcoming events, soonest first, to any signed-in user', async () => {
    await storeEvent('LATER', daysFromNow(10));
    await storeEvent('PAST', daysFromNow(-2));
    await storeEvent('SOONER', daysFromNow(1));

    const response = await request(app).get('/api/events').set(asUser);

    expect(response.status).toBe(200);
    expect(response.body.events.map((event: { code: string }) => event.code)).toEqual([
      'SOONER',
      'LATER',
    ]);
  });

  it('returns each event in the same shape as when it was created', async () => {
    await storeEvent('ROCK-2027', daysFromNow(30));

    const response = await request(app).get('/api/events').set(asUser);

    expect(response.body.events[0]).toStrictEqual({
      id: 'ROCK-2027',
      code: 'ROCK-2027',
      name: 'Rock Night',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      startsAt: daysFromNow(30).toISOString(),
      priceCents: 150_000,
      seatsAvailable: 200,
    });
  });

  it('returns an empty list when nothing is coming up', async () => {
    const response = await request(app).get('/api/events').set(asUser);

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({ events: [] });
  });

  it('responds 401 without a sign-in token', async () => {
    const response = await request(app).get('/api/events');

    expect(response.status).toBe(401);
  });
});
