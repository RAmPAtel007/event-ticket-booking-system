export { DomainError, type DomainErrorOptions, type ErrorDetails } from './domain-error';
export {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from './error-categories';
export { eventAlreadyStarted, eventCodeTaken, eventNotFound } from './event-errors';
export { emailTaken } from './user-errors';
