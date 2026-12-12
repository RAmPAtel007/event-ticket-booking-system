import { ConflictError, NotFoundError } from './error-categories';

/**
 * Also used for bookings that exist but belong to someone else, so a caller can never
 * learn whether another user's booking id is real.
 */
export function bookingNotFound(): NotFoundError {
  return new NotFoundError('BOOKING_NOT_FOUND', 'This booking does not exist.');
}

export function bookingAlreadyCancelled(): ConflictError {
  return new ConflictError('BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled.');
}
