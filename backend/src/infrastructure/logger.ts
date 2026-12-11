/**
 * The logging capability the app depends on. Kept as an interface so tests can spy on it
 * and production can swap console output for a structured logger without code changes.
 */
export interface Logger {
  error(message: string, context?: Record<string, unknown>): void;
}
