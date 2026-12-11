import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  BusinessRuleError,
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../../src/domain/errors';
import type { Logger } from '../../../src/infrastructure/logger';
import { createErrorHandler } from '../../../src/middleware/error-handler';
import { notFoundHandler } from '../../../src/middleware/not-found-handler';

function createLoggerSpy() {
  return { error: vi.fn<Logger['error']>() };
}

/** A minimal app wired like the real one: JSON body parsing, routes, 404 handler, error handler. */
function buildApp(handler: RequestHandler, logger: Logger = createLoggerSpy()) {
  const app = express();
  app.use(express.json());
  app.get('/test', handler);
  app.post('/test', handler);
  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));
  return app;
}

function throwing(error: unknown): RequestHandler {
  return () => {
    throw error;
  };
}

const GENERIC_SERVER_ERROR = {
  error: {
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Something went wrong on our side. Please try again later.',
  },
};

describe('error handler', () => {
  describe('domain errors', () => {
    it.each([
      { ErrorClass: ValidationError, status: 400 },
      { ErrorClass: UnauthorizedError, status: 401 },
      { ErrorClass: ForbiddenError, status: 403 },
      { ErrorClass: NotFoundError, status: 404 },
      { ErrorClass: ConflictError, status: 409 },
      { ErrorClass: BusinessRuleError, status: 422 },
    ])('responds $status for a $ErrorClass.name', async ({ ErrorClass, status }) => {
      const app = buildApp(throwing(new ErrorClass('SOME_CODE', 'A clear explanation')));

      const response = await request(app).get('/test');

      expect(response.status).toBe(status);
      expect(response.body).toStrictEqual({
        error: { code: 'SOME_CODE', message: 'A clear explanation' },
      });
    });

    it('includes the error details in the response when present', async () => {
      const error = new BusinessRuleError('INSUFFICIENT_SEATS', 'Only 3 seats are available', {
        details: { requested: 5, available: 3 },
      });
      const app = buildApp(throwing(error));

      const response = await request(app).get('/test');

      expect(response.body).toStrictEqual({
        error: {
          code: 'INSUFFICIENT_SEATS',
          message: 'Only 3 seats are available',
          details: { requested: 5, available: 3 },
        },
      });
    });

    it('handles errors thrown by async route handlers', async () => {
      const app = buildApp(async () => {
        await Promise.resolve();
        throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
      });

      const response = await request(app).get('/test');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it('does not log expected domain errors, since they are not server faults', async () => {
      const logger = createLoggerSpy();
      const app = buildApp(throwing(new ConflictError('EVENT_CODE_TAKEN', 'Code taken')), logger);

      await request(app).get('/test');

      expect(logger.error).not.toHaveBeenCalled();
    });
  });

  describe('request validation errors (Zod)', () => {
    const bookingSchema = z.object({ tickets: z.number().int().min(1), note: z.string() });

    it('responds 400 and lists every invalid field', async () => {
      const app = buildApp((req, res) => {
        bookingSchema.parse(req.body);
        res.sendStatus(204);
      });

      const response = await request(app).post('/test').send({ tickets: 0 });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(response.body.error.details.issues).toEqual(
        expect.arrayContaining([
          { path: 'tickets', message: expect.any(String) },
          { path: 'note', message: expect.any(String) },
        ]),
      );
    });
  });

  describe('request body errors', () => {
    it('responds 400 for malformed JSON instead of crashing with 500', async () => {
      const app = buildApp((_req, res) => res.sendStatus(204));

      const response = await request(app)
        .post('/test')
        .set('Content-Type', 'application/json')
        .send('{"tickets": ');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MALFORMED_JSON');
    });

    it('responds 413 when the request body is too large', async () => {
      const app = buildApp((_req, res) => res.sendStatus(204));

      const response = await request(app)
        .post('/test')
        .send({ note: 'x'.repeat(200 * 1024) });

      expect(response.status).toBe(413);
      expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    });
  });

  describe('unexpected errors', () => {
    it('responds 500 with a generic message that leaks no internal details', async () => {
      const app = buildApp(throwing(new Error('connect ECONNREFUSED 10.0.0.5:5432')));

      const response = await request(app).get('/test');

      expect(response.status).toBe(500);
      expect(response.body).toStrictEqual(GENERIC_SERVER_ERROR);
      expect(JSON.stringify(response.body)).not.toContain('ECONNREFUSED');
    });

    it('logs the original error so it can be investigated', async () => {
      const logger = createLoggerSpy();
      const original = new Error('connect ECONNREFUSED 10.0.0.5:5432');
      const app = buildApp(throwing(original), logger);

      await request(app).get('/test');

      expect(logger.error).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ error: original }),
      );
    });

    it('treats a DomainError category missing from the status table as unexpected', async () => {
      class CategoryNobodyMappedError extends DomainError {}
      const logger = createLoggerSpy();
      const app = buildApp(throwing(new CategoryNobodyMappedError('NEW_CODE', 'Internal')), logger);

      const response = await request(app).get('/test');

      expect(response.status).toBe(500);
      expect(response.body).toStrictEqual(GENERIC_SERVER_ERROR);
      expect(logger.error).toHaveBeenCalledOnce();
    });

    it.each(['toString', 'constructor', 'hasOwnProperty'])(
      'treats an error with an unrelated type "%s" as unexpected, not as a body error',
      async (type) => {
        const logger = createLoggerSpy();
        const app = buildApp(
          throwing(Object.assign(new Error('Library failure'), { type })),
          logger,
        );

        const response = await request(app).get('/test');

        expect(response.status).toBe(500);
        expect(response.body).toStrictEqual(GENERIC_SERVER_ERROR);
        expect(logger.error).toHaveBeenCalledOnce();
      },
    );

    it('responds 500 even when something other than an Error is thrown', async () => {
      const app = buildApp(throwing('a plain string'));

      const response = await request(app).get('/test');

      expect(response.status).toBe(500);
      expect(response.body).toStrictEqual(GENERIC_SERVER_ERROR);
    });
  });
});

describe('not-found handler', () => {
  it('responds 404 with the method and path for unknown routes', async () => {
    const app = buildApp((_req, res) => res.sendStatus(204));

    const response = await request(app).delete('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toStrictEqual({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route DELETE /api/does-not-exist does not exist',
      },
    });
  });
});
