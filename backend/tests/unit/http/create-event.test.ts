import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { daysFromNow } from '../../support/event-fixtures';
import { asAdmin, asUser, createTestApp } from '../../support/test-app';

const START = daysFromNow(30);

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    code: 'rock-2027',
    name: 'Rock Night',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert',
    startsAt: START.toISOString(),
    priceCents: 150_000,
    seatsAvailable: 200,
    ...overrides,
  };
}

describe('POST /api/events', () => {
  let app: ReturnType<typeof createTestApp>['app'];

  beforeEach(() => {
    ({ app } = createTestApp());
  });

  it('lets an admin create an event and returns it with 201', async () => {
    const response = await request(app).post('/api/events').set(asAdmin).send(validBody());

    expect(response.status).toBe(201);
    expect(response.body).toStrictEqual({
      event: {
        id: expect.any(String),
        code: 'ROCK-2027',
        name: 'Rock Night',
        venue: 'NSCI Dome, Mumbai',
        category: 'concert',
        startsAt: START.toISOString(),
        priceCents: 150_000,
        seatsAvailable: 200,
      },
    });
    expect(response.headers.location).toBe(`/api/events/${response.body.event.id}`);
  });

  it('responds 401 without a sign-in token', async () => {
    const response = await request(app).post('/api/events').send(validBody());

    expect(response.status).toBe(401);
  });

  it('responds 403 to a user who is not an admin', async () => {
    const response = await request(app).post('/api/events').set(asUser).send(validBody());

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ADMIN_ONLY');
  });

  it('responds 400 listing every missing field', async () => {
    const response = await request(app).post('/api/events').set(asAdmin).send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    const paths = response.body.error.details.issues.map((issue: { path: string }) => issue.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'code',
        'name',
        'venue',
        'category',
        'startsAt',
        'priceCents',
        'seatsAvailable',
      ]),
    );
  });

  it.each([
    { field: 'category', value: 'opera' },
    { field: 'startsAt', value: 'next friday' },
    { field: 'priceCents', value: 99.5 },
    { field: 'seatsAvailable', value: -1 },
  ])('responds 400 when $field is $value', async ({ field, value }) => {
    const response = await request(app)
      .post('/api/events')
      .set(asAdmin)
      .send(validBody({ [field]: value }));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('responds 400 to unknown fields, so typos such as "price" are not silently ignored', async () => {
    const response = await request(app)
      .post('/api/events')
      .set(asAdmin)
      .send(validBody({ price: 1500 }));

    expect(response.status).toBe(400);
  });

  it('responds 400 with INVALID_EVENT_CODE for a badly formatted code', async () => {
    const response = await request(app)
      .post('/api/events')
      .set(asAdmin)
      .send(validBody({ code: 'rock night!' }));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_EVENT_CODE');
  });

  it('responds 409 when the code is already used', async () => {
    await request(app).post('/api/events').set(asAdmin).send(validBody());

    const response = await request(app)
      .post('/api/events')
      .set(asAdmin)
      .send(validBody({ code: 'ROCK-2027' }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_CODE_TAKEN');
  });

  it('responds 422 when the event would start in the past', async () => {
    const response = await request(app)
      .post('/api/events')
      .set(asAdmin)
      .send(validBody({ startsAt: daysFromNow(-1).toISOString() }));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('EVENT_START_IN_PAST');
  });
});
