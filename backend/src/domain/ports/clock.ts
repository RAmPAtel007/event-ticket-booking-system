/** Source of the current time, injected so time-based rules can be tested deterministically. */
export interface Clock {
  now(): Date;
}
