import type { Logger } from './logger';

/** Writes to stdout/stderr, where hosting platforms collect logs. */
export class ConsoleLogger implements Logger {
  info(message: string): void {
    console.log(`[info] ${message}`);
  }

  error(message: string, context?: Record<string, unknown>): void {
    console.error(`[error] ${message}`, context ?? '');
  }
}
