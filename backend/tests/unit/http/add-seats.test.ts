import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { validEventProps } from '../../support/event-fixtures';
import { asAdmin, asUser, createTestApp } from '../../support/test-app';

describe('POST /api/events/:id/add-seats', () => {
  let app: ReturnType<typeof createTestApp>['app'];

  beforeEach(async () => {
    const testApp = createTestApp();
    app = testApp.app;
    await testApp.eventRepository.create(
      Event.create(validEventProps({ id: 'rock', seatsAvailable: 200 })),
    );
  });

  it('lets an admin add seats and returns the updated event', async () => {
    const response = await request(app)
      .post('/api/events/rock/add-seats')
      .set(asAdmin)
      .send({ seats: 5 });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ id: 'rock', seatsAvailable: 205 });
  });

  it.each([
    ['zero', { seats: 0 }],
    ['a negative number', { seats: -1 }],
    ['a fraction', { seats: 1.5 }],
    ['a string', { seats: '5' }],
    ['a missing value', {}],
    ['an unknown field', { seats: 5, price: 10 }],
  ])('responds 400 VALIDATION_FAILED for %s', async (_label, body) => {
    const response = await request(app).post('/api/events/rock/add-seats').set(asAdmin).send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('responds 404 for an unknown event', async () => {
    const response = await request(app)
      .post('/api/events/missing/add-seats')
      .set(asAdmin)
      .send({ seats: 5 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('responds 403 to a user who is not an admin', async () => {
    const response = await request(app)
      .post('/api/events/rock/add-seats')
      .set(asUser)
      .send({ seats: 5 });

    expect(response.status).toBe(403);
  });

  it('responds 401 without a sign-in token', async () => {
    const response = await request(app).post('/api/events/rock/add-seats').send({ seats: 5 });

    expect(response.status).toBe(401);
  });
});
