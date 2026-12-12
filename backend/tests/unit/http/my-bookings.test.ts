import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { NOW, validEventProps } from '../../support/event-fixtures';
import { asAdmin, asUser, createTestApp } from '../../support/test-app';

describe('GET /api/bookings/me', () => {
  let app: ReturnType<typeof createTestApp>['app'];

  beforeEach(async () => {
    const testApp = createTestApp();
    app = testApp.app;
    await testApp.eventRepository.create(
      Event.create(validEventProps({ id: 'rock', priceCents: 150_000 })),
    );
  });

  it("lists the signed-in user's bookings with their events", async () => {
    await request(app).post('/api/events/rock/book').set(asUser).send({ tickets: 2 });

    const response = await request(app).get('/api/bookings/me').set(asUser);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      bookings: [
        {
          id: expect.any(String),
          eventId: 'rock',
          tickets: 2,
          unitPriceCents: 150_000,
          totalPriceCents: 300_000,
          status: 'confirmed',
          bookedAt: NOW.toISOString(),
          cancelledAt: null,
          canCancel: true,
          event: {
            id: 'rock',
            code: 'ROCK-2027',
            name: 'Rock Night',
            venue: 'NSCI Dome, Mumbai',
            startsAt: validEventProps().startsAt.toISOString(),
          },
        },
      ],
    });
  });

  it("shows nobody else's bookings, not even to an admin", async () => {
    await request(app).post('/api/events/rock/book').set(asUser).send({ tickets: 1 });

    const response = await request(app).get('/api/bookings/me').set(asAdmin);

    expect(response.body).toEqual({ bookings: [] });
  });

  it('responds 401 without a sign-in token', async () => {
    const response = await request(app).get('/api/bookings/me');

    expect(response.status).toBe(401);
  });
});
