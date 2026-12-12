import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { NOW, daysFromNow, validEventProps } from '../../support/event-fixtures';
import { asUser, createTestApp } from '../../support/test-app';

describe('POST /api/events/:id/book', () => {
  let testApp: ReturnType<typeof createTestApp>;

  async function seatsLeft(eventId = 'rock'): Promise<number | undefined> {
    return (await testApp.eventRepository.findById(eventId))?.seatsAvailable;
  }

  function book(eventId: string, body: unknown) {
    return request(testApp.app)
      .post(`/api/events/${eventId}/book`)
      .set(asUser)
      .send(body as object);
  }

  beforeEach(async () => {
    testApp = createTestApp();
    await testApp.eventRepository.create(
      Event.create(validEventProps({ id: 'rock', seatsAvailable: 10, priceCents: 150_000 })),
    );
  });

  it('books tickets for the signed-in user, answering 201 with the booking', async () => {
    const response = await book('rock', { tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.headers.location).toBe(`/api/bookings/${response.body.booking.id}`);
    expect(response.body).toEqual({
      booking: {
        id: expect.any(String),
        eventId: 'rock',
        tickets: 2,
        unitPriceCents: 150_000,
        totalPriceCents: 300_000,
        status: 'confirmed',
        bookedAt: NOW.toISOString(),
        cancelledAt: null,
      },
    });
    expect(await seatsLeft()).toBe(8);
  });

  it('records the booking under the user from the token, never one named in the body', async () => {
    await book('rock', { tickets: 1 });

    expect(testApp.bookingRepository.all().map((booking) => booking.userId)).toEqual(['user-1']);
  });

  it.each([
    ['zero tickets', { tickets: 0 }],
    ['negative tickets', { tickets: -1 }],
    ['a fraction of a ticket', { tickets: 1.5 }],
    ['tickets as a string', { tickets: '2' }],
    ['no tickets field', {}],
    ['someone else as the owner', { tickets: 1, userId: 'user-2' }],
    ['a chosen price', { tickets: 1, unitPriceCents: 1 }],
  ])('responds 400 VALIDATION_FAILED for %s, taking no seats', async (_label, body) => {
    const response = await book('rock', body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(await seatsLeft()).toBe(10);
  });

  it('responds 404 EVENT_NOT_FOUND for an unknown event', async () => {
    const response = await book('missing', { tickets: 1 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('responds 422 INSUFFICIENT_SEATS with the numbers, taking no seats', async () => {
    const response = await book('rock', { tickets: 11 });

    expect(response.status).toBe(422);
    expect(response.body.error).toMatchObject({
      code: 'INSUFFICIENT_SEATS',
      details: { requested: 11, available: 10 },
    });
    expect(await seatsLeft()).toBe(10);
  });

  it('responds 422 EVENT_ALREADY_STARTED for a past event', async () => {
    await testApp.eventRepository.create(
      Event.create(validEventProps({ id: 'past', code: 'PAST-2027', startsAt: daysFromNow(-1) })),
    );

    const response = await book('past', { tickets: 1 });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('responds 401 without a sign-in token', async () => {
    const response = await request(testApp.app).post('/api/events/rock/book').send({ tickets: 1 });

    expect(response.status).toBe(401);
    expect(await seatsLeft()).toBe(10);
  });
});
