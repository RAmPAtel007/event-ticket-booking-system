import type { Clock } from '../../src/domain/ports/clock';

/** A clock that only moves when a test moves it. */
export class FixedClock implements Clock {
  constructor(private current: Date) {}

  now(): Date {
    return new Date(this.current);
  }

  setTo(date: Date): void {
    this.current = new Date(date);
  }
}
