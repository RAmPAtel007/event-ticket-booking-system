import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { NOW, ONE_DAY_MS, validEventProps } from '../../support/event-fixtures';
import { asAdmin, asUser, createTestApp } from '../../support/test-app';

describe('POST /api/bookings/:id/cancel', () => {
  let testApp: ReturnType<typeof createTestApp>;
  let bookingId: string;

  async function seatsLeft(): Promise<number | undefined> {
    return (await testApp.eventRepository.findById('rock'))?.seatsAvailable;
  }

  function cancel(id: string, headers: Record<string, string> = asUser) {
    return request(testApp.app).post(`/api/bookings/${id}/cancel`).set(headers);
  }

  beforeEach(async () => {
    testApp = createTestApp();
    await testApp.eventRepository.create(
      Event.create(validEventProps({ id: 'rock', seatsAvailable: 10 })),
    );
    const booked = await request(testApp.app)
      .post('/api/events/rock/book')
      .set(asUser)
      .send({ tickets: 3 });
    bookingId = booked.body.booking.id;
  });

  it('cancels the booking, answering 200 with it, and gives the seats back', async () => {
    const response = await cancel(bookingId);

    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({
      id: bookingId,
      status: 'cancelled',
      cancelledAt: NOW.toISOString(),
    });
    expect(await seatsLeft()).toBe(10);
  });

  it("answers 404 BOOKING_NOT_FOUND for someone else's booking, even to an admin", async () => {
    const response = await cancel(bookingId, asAdmin);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('BOOKING_NOT_FOUND');
    expect(await seatsLeft()).toBe(7);
  });

  it('answers 409 BOOKING_ALREADY_CANCELLED the second time', async () => {
    await cancel(bookingId);

    const response = await cancel(bookingId);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    expect(await seatsLeft()).toBe(10);
  });

  it('answers 422 EVENT_ALREADY_STARTED once the event has begun', async () => {
    testApp.clock.setTo(new Date(NOW.getTime() + 31 * ONE_DAY_MS));

    const response = await cancel(bookingId);

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('answers 401 without a sign-in token', async () => {
    const response = await request(testApp.app).post(`/api/bookings/${bookingId}/cancel`);

    expect(response.status).toBe(401);
    expect(await seatsLeft()).toBe(7);
  });
});
