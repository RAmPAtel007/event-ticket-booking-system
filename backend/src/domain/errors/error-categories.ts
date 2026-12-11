import { DomainError } from './domain-error';

/** The input itself is invalid, whatever the system's state (e.g. 0 tickets, malformed date). */
export class ValidationError extends DomainError {}

/** The caller is not identified: missing or invalid token, or wrong login credentials. */
export class UnauthorizedError extends DomainError {}

/** The caller is identified but not allowed (not an admin, not the booking's owner). */
export class ForbiddenError extends DomainError {}

/** The requested event, booking or user does not exist. */
export class NotFoundError extends DomainError {}

/** The request clashes with existing data (duplicate event code, booking already cancelled). */
export class ConflictError extends DomainError {}

/** The input is valid, but a business rule forbids it right now (not enough seats, event started). */
export class BusinessRuleError extends DomainError {}
