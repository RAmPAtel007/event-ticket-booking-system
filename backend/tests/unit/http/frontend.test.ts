import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from '../../support/test-app';

/** Serving the built React app from the API's own origin, as in production. */
describe('serving the frontend', () => {
  let frontendDir: string;
  let app: ReturnType<typeof createTestApp>['app'];

  beforeAll(async () => {
    frontendDir = await mkdtemp(path.join(tmpdir(), 'frontend-'));
    await mkdir(path.join(frontendDir, 'assets'));
    await writeFile(
      path.join(frontendDir, 'index.html'),
      '<!doctype html><div id="root">SPA</div>',
    );
    await writeFile(path.join(frontendDir, 'assets', 'index-abc123.js'), 'console.log("app")');
    app = createTestApp({ frontendDir }).app;
  });

  afterAll(async () => {
    await rm(frontendDir, { recursive: true, force: true });
  });

  it('serves the app at the root, never cached so a new release shows at once', async () => {
    const response = await request(app).get('/').set('Accept', 'text/html');

    expect(response.status).toBe(200);
    expect(response.text).toContain('SPA');
    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it.each(['/events', '/bookings', '/admin/events'])(
    'serves the app for the page address %s, so reloading or sharing a link works',
    async (page) => {
      const response = await request(app).get(page).set('Accept', 'text/html');

      expect(response.status).toBe(200);
      expect(response.text).toContain('SPA');
    },
  );

  it('serves fingerprinted assets with a long cache life', async () => {
    const response = await request(app).get('/assets/index-abc123.js');

    expect(response.status).toBe(200);
    expect(response.text).toContain('console.log');
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('keeps unknown API addresses as JSON 404s, never the app page', async () => {
    const response = await request(app).get('/api/nope').set('Accept', 'text/html');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('does not answer a missing image or a POST with the app page', async () => {
    const image = await request(app).get('/missing.png').set('Accept', 'image/png');
    const post = await request(app).post('/bookings').set('Accept', 'text/html');

    expect(image.status).toBe(404);
    expect(post.status).toBe(404);
  });

  it('serves no pages at all when no frontend folder is configured (development)', async () => {
    const response = await request(createTestApp().app).get('/').set('Accept', 'text/html');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
