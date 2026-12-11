import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import {
  BusinessRuleError,
  ConflictError,
  DomainError,
  type ErrorDetails,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../domain/errors';
import type { Logger } from '../infrastructure/logger';

interface ErrorResponseBody {
  code: string;
  message: string;
  details?: ErrorDetails;
}

interface HttpErrorResponse {
  status: number;
  body: ErrorResponseBody;
}

type DomainErrorClass = abstract new (...args: never[]) => DomainError;

/** The one place where domain error categories are translated into HTTP status codes. */
const STATUS_BY_ERROR_CATEGORY: ReadonlyArray<readonly [DomainErrorClass, number]> = [
  [ValidationError, 400],
  [UnauthorizedError, 401],
  [ForbiddenError, 403],
  [NotFoundError, 404],
  [ConflictError, 409],
  [BusinessRuleError, 422],
];

const INTERNAL_SERVER_ERROR: HttpErrorResponse = {
  status: 500,
  body: {
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Something went wrong on our side. Please try again later.',
  },
};

/**
 * Errors raised by express.json() carry a `type` describing what was wrong with the body.
 * A Map, not a plain object: a lookup like `"toString"` must miss rather than return an
 * inherited Object.prototype member.
 */
const BODY_PARSER_ERRORS: ReadonlyMap<string, HttpErrorResponse> = new Map([
  [
    'entity.parse.failed',
    {
      status: 400,
      body: { code: 'MALFORMED_JSON', message: 'The request body is not valid JSON.' },
    },
  ],
  [
    'entity.too.large',
    {
      status: 413,
      body: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' },
    },
  ],
]);

function statusFor(error: DomainError): number | undefined {
  return STATUS_BY_ERROR_CATEGORY.find(([ErrorClass]) => error instanceof ErrorClass)?.[1];
}

/**
 * A category missing from the table is a programming mistake, not a client error,
 * so it falls through to the logged 500 instead of guessing a status.
 */
function fromDomainError(error: DomainError): HttpErrorResponse | undefined {
  const status = statusFor(error);
  if (status === undefined) return undefined;

  const { code, message, details } = error;
  return { status, body: details === undefined ? { code, message } : { code, message, details } };
}

function fromZodError(error: ZodError): HttpErrorResponse {
  return {
    status: 400,
    body: {
      code: 'VALIDATION_FAILED',
      message: 'The request contains invalid fields.',
      details: {
        issues: error.issues.map((issue) => ({
          path: issue.path.map(String).join('.'),
          message: issue.message,
        })),
      },
    },
  };
}

function fromBodyParserError(error: unknown): HttpErrorResponse | undefined {
  if (typeof error !== 'object' || error === null || !('type' in error)) return undefined;
  return typeof error.type === 'string' ? BODY_PARSER_ERRORS.get(error.type) : undefined;
}

/** Translates a known error into a response, or returns undefined for unexpected ones. */
function toHttpErrorResponse(error: unknown): HttpErrorResponse | undefined {
  if (error instanceof DomainError) return fromDomainError(error);
  if (error instanceof ZodError) return fromZodError(error);
  return fromBodyParserError(error);
}

/**
 * Centralised error handler, registered last. Known errors become clear 4xx responses;
 * anything else is logged and answered with a generic 500 that reveals no internals.
 */
export function createErrorHandler({ logger }: { logger: Logger }): ErrorRequestHandler {
  // Express recognises error handlers by their four parameters, so `_next` must stay.
  return (error: unknown, req, res, _next) => {
    let response = toHttpErrorResponse(error);
    if (!response) {
      logger.error('Unhandled error while processing request', {
        error,
        method: req.method,
        path: req.path,
      });
      response = INTERNAL_SERVER_ERROR;
    }
    res.status(response.status).json({ error: response.body });
  };
}
