export type ErrorDetails = Readonly<Record<string, unknown>>;

export interface DomainErrorOptions {
  /** Extra, client-safe context, e.g. `{ requested: 5, available: 3 }`. */
  details?: ErrorDetails;
  /** The lower-level error that triggered this one, kept for logs only. */
  cause?: unknown;
}

/**
 * Base class for every failure the domain can describe.
 *
 * It says *what* went wrong. Which HTTP status that means is decided only by the
 * error-handling middleware, so the domain never depends on the web layer.
 */
export abstract class DomainError extends Error {
  /** Stable, machine-readable identifier, e.g. `INSUFFICIENT_SEATS`. */
  readonly code: string;
  readonly details: ErrorDetails | undefined;

  constructor(code: string, message: string, { details, cause }: DomainErrorOptions = {}) {
    // Only pass `cause` when there is one, so logs don't show `cause: undefined`.
    super(message, cause === undefined ? undefined : { cause });
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}
