import type { RequestHandler } from 'express';
import { NotFoundError } from '../domain/errors';

/** Registered after all routes: any request that reaches it matched no route. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError('ROUTE_NOT_FOUND', `Route ${req.method} ${req.path} does not exist`));
};
