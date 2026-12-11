import { ValidationError } from '../errors';

/** Deliberately simple: something@domain.tld with no spaces. Real proof needs a confirmation email. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LENGTH = 254;

/** An email address, stored lower-case so one person cannot register twice by changing case. */
export class Email {
  private constructor(readonly value: string) {}

  static create(raw: string): Email {
    const normalised = raw.trim().toLowerCase();
    if (normalised.length > MAX_LENGTH || !EMAIL_PATTERN.test(normalised)) {
      throw new ValidationError('INVALID_EMAIL', 'Please enter a valid email address.');
    }
    return new Email(normalised);
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }
}
