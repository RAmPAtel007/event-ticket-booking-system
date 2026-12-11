import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../domain/errors';

/** Role-based access control: only admins may continue. Runs after authentication. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    throw new UnauthorizedError('AUTHENTICATION_REQUIRED', 'Please sign in to continue.');
  }
  if (req.user.role !== 'admin') {
    throw new ForbiddenError('ADMIN_ONLY', 'Only administrators can perform this action.');
  }
  next();
};
