import { ValidationError } from '../errors';

export const MIN_PASSWORD_LENGTH = 8;
/** Generous, but bounded so a huge input cannot make hashing slow. */
export const MAX_PASSWORD_LENGTH = 128;

/**
 * Length is the rule that matters most for strength (NIST SP 800-63B), so that is what
 * is enforced. The password itself never appears in the error.
 */
export function assertAcceptablePassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new ValidationError(
      'WEAK_PASSWORD',
      `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    );
  }
}
