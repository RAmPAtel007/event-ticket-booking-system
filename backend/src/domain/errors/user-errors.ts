import { ConflictError } from './error-categories';

/** Raised wherever a duplicate email is caught: by the service or by the database. */
export function emailTaken(): ConflictError {
  return new ConflictError('EMAIL_TAKEN', 'An account with this email already exists.');
}
