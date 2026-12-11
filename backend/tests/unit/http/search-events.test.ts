import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { daysFromNow } from '../../support/event-fixtures';
import { storeSearchCatalogue } from '../../support/search-fixtures';
import { asUser, createTestApp } from '../../support/test-app';

describe('GET /api/events/search', () => {
  let app: ReturnType<typeof createTestApp>['app'];

  beforeEach(async () => {
    const testApp = createTestApp();
    app = testApp.app;
    await storeSearchCatalogue(testApp.eventRepository);
  });

  function search(query: Record<string, string>) {
    return request(app).get('/api/events/search').query(query).set(asUser);
  }

  function codesIn(body: { events: { code: string }[] }): string[] {
    return body.events.map((event) => event.code);
  }

  it('combines text, category, date and price filters from the query string', async () => {
    const response = await search({
      venue: 'nsci',
      category: 'concert',
      startsFrom: daysFromNow(1).toISOString(),
      startsTo: daysFromNow(15).toISOString(),
      minPriceCents: '100000',
      maxPriceCents: '200000',
    });

    expect(response.status).toBe(200);
    expect(codesIn(response.body)).toEqual(['ROCK-MUM']);
  });

  it('returns every upcoming event when the query is empty', async () => {
    const response = await search({});

    expect(codesIn(response.body)).toEqual(['ROCK-MUM', 'JAZZ-PUNE', 'TECH-CONF']);
  });

  it('ignores filters left blank, as an empty search form sends them', async () => {
    const response = await search({ name: '', venue: '  ', category: '' });

    expect(response.status).toBe(200);
    expect(codesIn(response.body)).toEqual(['ROCK-MUM', 'JAZZ-PUNE', 'TECH-CONF']);
  });

  it.each([
    { param: 'minPriceCents', value: 'cheap' },
    { param: 'maxPriceCents', value: '-1' },
    { param: 'startsFrom', value: 'tomorrow' },
    { param: 'category', value: 'opera' },
    { param: 'sort', value: 'price' },
  ])('responds 400 when $param is $value', async ({ param, value }) => {
    const response = await search({ [param]: value });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('responds 400 with INVALID_DATE_RANGE when the range ends before it starts', async () => {
    const response = await search({
      startsFrom: daysFromNow(10).toISOString(),
      startsTo: daysFromNow(5).toISOString(),
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_DATE_RANGE');
  });

  it('responds 401 without a sign-in token', async () => {
    const response = await request(app).get('/api/events/search');

    expect(response.status).toBe(401);
  });
});
