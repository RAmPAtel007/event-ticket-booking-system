import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { validEventProps } from '../../support/event-fixtures';
import { asAdmin, asUser, createTestApp } from '../../support/test-app';

describe('DELETE /api/events/:id', () => {
  let app: ReturnType<typeof createTestApp>['app'];

  beforeEach(async () => {
    const testApp = createTestApp();
    app = testApp.app;
    await testApp.eventRepository.create(Event.create(validEventProps({ id: 'rock' })));
  });

  it('lets an admin remove an event, answering 204 with no body', async () => {
    const response = await request(app).delete('/api/events/rock').set(asAdmin);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
  });

  it('no longer lists the event afterwards', async () => {
    await request(app).delete('/api/events/rock').set(asAdmin);

    const listing = await request(app).get('/api/events').set(asUser);

    expect(listing.body.events).toEqual([]);
  });

  it('responds 409 EVENT_HAS_BOOKINGS for an event someone has booked, keeping it', async () => {
    await request(app).post('/api/events/rock/book').set(asUser).send({ tickets: 1 });

    const response = await request(app).delete('/api/events/rock').set(asAdmin);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    const listing = await request(app).get('/api/events').set(asUser);
    expect(listing.body.events).toHaveLength(1);
  });

  it('responds 404 for an unknown event', async () => {
    const response = await request(app).delete('/api/events/missing').set(asAdmin);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('responds 403 to a user who is not an admin', async () => {
    const response = await request(app).delete('/api/events/rock').set(asUser);

    expect(response.status).toBe(403);
  });

  it('responds 401 without a sign-in token', async () => {
    const response = await request(app).delete('/api/events/rock');

    expect(response.status).toBe(401);
  });
});
