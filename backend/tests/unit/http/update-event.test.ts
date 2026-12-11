import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { daysFromNow, validEventProps } from '../../support/event-fixtures';
import { asAdmin, asUser, createTestApp } from '../../support/test-app';

const NEW_START = daysFromNow(45);

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    code: 'ROCK-2027',
    name: 'Rock Night (Extended)',
    venue: 'Jio World Garden, Mumbai',
    category: 'concert',
    startsAt: NEW_START.toISOString(),
    priceCents: 175_000,
    ...overrides,
  };
}

describe('PUT /api/events/:id', () => {
  let app: ReturnType<typeof createTestApp>['app'];

  beforeEach(async () => {
    const testApp = createTestApp();
    app = testApp.app;
    await testApp.eventRepository.create(
      Event.create(validEventProps({ id: 'rock', code: 'ROCK-2027', seatsAvailable: 120 })),
    );
    await testApp.eventRepository.create(
      Event.create(validEventProps({ id: 'jazz', code: 'JAZZ-2027' })),
    );
  });

  it('lets an admin update the details and returns the updated event', async () => {
    const response = await request(app).put('/api/events/rock').set(asAdmin).send(validBody());

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      event: {
        id: 'rock',
        code: 'ROCK-2027',
        name: 'Rock Night (Extended)',
        venue: 'Jio World Garden, Mumbai',
        category: 'concert',
        startsAt: NEW_START.toISOString(),
        priceCents: 175_000,
        seatsAvailable: 120,
      },
    });
  });

  it('responds 400 when the body tries to set the seat count', async () => {
    const response = await request(app)
      .put('/api/events/rock')
      .set(asAdmin)
      .send(validBody({ seatsAvailable: 999 }));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('responds 400 when a field is missing, since PUT replaces all details', async () => {
    const { venue, ...withoutVenue } = validBody();

    const response = await request(app).put('/api/events/rock').set(asAdmin).send(withoutVenue);

    expect(response.status).toBe(400);
  });

  it('responds 404 for an unknown event', async () => {
    const response = await request(app).put('/api/events/missing').set(asAdmin).send(validBody());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('responds 409 when the code belongs to another event', async () => {
    const response = await request(app)
      .put('/api/events/rock')
      .set(asAdmin)
      .send(validBody({ code: 'JAZZ-2027' }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_CODE_TAKEN');
  });

  it('responds 403 to a user who is not an admin', async () => {
    const response = await request(app).put('/api/events/rock').set(asUser).send(validBody());

    expect(response.status).toBe(403);
  });

  it('responds 401 without a sign-in token', async () => {
    const response = await request(app).put('/api/events/rock').send(validBody());

    expect(response.status).toBe(401);
  });
});
