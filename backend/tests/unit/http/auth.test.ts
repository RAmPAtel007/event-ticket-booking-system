import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestApp } from '../../support/test-app';

const ASHA = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse' };

describe('auth endpoints', () => {
  let app: ReturnType<typeof createTestApp>['app'];

  beforeEach(() => {
    app = createTestApp().app;
  });

  describe('POST /api/auth/register', () => {
    it('creates an account without a sign-in token, answering 201 with the user and a token', async () => {
      const response = await request(app).post('/api/auth/register').send(ASHA);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        user: { id: expect.any(String), name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
        token: expect.any(String),
      });
    });

    it('never sends the password or its hash back', async () => {
      const response = await request(app).post('/api/auth/register').send(ASHA);

      expect(response.text).not.toContain('correct horse');
      expect(response.text).not.toContain('passwordHash');
    });

    it.each([
      ['a missing password', { name: ASHA.name, email: ASHA.email }],
      ['a non-string email', { ...ASHA, email: 42 }],
      ['an attempt to choose a role', { ...ASHA, role: 'admin' }],
    ])('responds 400 VALIDATION_FAILED for %s', async (_label, body) => {
      const response = await request(app).post('/api/auth/register').send(body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_FAILED');
    });

    it.each([
      ['WEAK_PASSWORD', { ...ASHA, password: 'short' }],
      ['INVALID_EMAIL', { ...ASHA, email: 'not-an-email' }],
      ['INVALID_USER_NAME', { ...ASHA, name: '   ' }],
    ])('responds 400 %s when a rule is broken', async (code, body) => {
      const response = await request(app).post('/api/auth/register').send(body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe(code);
    });

    it('responds 409 EMAIL_TAKEN for an email already registered', async () => {
      await request(app).post('/api/auth/register').send(ASHA);

      const response = await request(app)
        .post('/api/auth/register')
        .send({ ...ASHA, email: 'ASHA@example.com' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('EMAIL_TAKEN');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send(ASHA);
    });

    it('answers 200 with the user and a token for the right credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: ASHA.email, password: ASHA.password });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        user: { id: expect.any(String), name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
        token: expect.any(String),
      });
    });

    it('responds 401 INVALID_CREDENTIALS for a wrong password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: ASHA.email, password: 'wrong horse' });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('responds 400 VALIDATION_FAILED when the password is missing', async () => {
      const response = await request(app).post('/api/auth/login').send({ email: ASHA.email });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_FAILED');
    });
  });
});
