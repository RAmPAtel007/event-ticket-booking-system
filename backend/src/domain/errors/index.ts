export { DomainError, type DomainErrorOptions, type ErrorDetails } from './domain-error';
export {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from './error-categories';
export {
  eventAlreadyStarted,
  eventCodeTaken,
  eventHasBookings,
  eventNotFound,
} from './event-errors';
export { bookingAlreadyCancelled, bookingNotFound } from './booking-errors';
export { emailTaken } from './user-errors';
