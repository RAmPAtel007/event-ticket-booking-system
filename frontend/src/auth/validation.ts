/**
 * Form checks that mirror the backend's rules, so users get instant feedback.
 * They are a convenience only: the server checks everything again.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_NAME_LENGTH = 100;

export function validateEmail(email: string): string | undefined {
  if (email === '') return 'Enter your email address.';
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address, like name@example.com.';
  }
  return undefined;
}

/** Signing in only needs something typed: the server decides whether it is right. */
export function validateSignInPassword(password: string): string | undefined {
  return password === '' ? 'Enter your password.' : undefined;
}

export function validateNewPassword(password: string): string | undefined {
  if (password.length < MIN_PASSWORD_LENGTH)
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password.length > MAX_PASSWORD_LENGTH)
    return `Use at most ${MAX_PASSWORD_LENGTH} characters.`;
  return undefined;
}

export function validateName(name: string): string | undefined {
  if (name === '') return 'Enter your name.';
  if (name.length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`;
  return undefined;
}

/** Only the fields that failed, so an empty object means the form is valid. */
export function collectErrors<T extends string>(
  checks: Record<T, string | undefined>,
): Partial<Record<T, string>> {
  return Object.fromEntries(
    Object.entries(checks).filter(([, message]) => message !== undefined),
  ) as Partial<Record<T, string>>;
}

const DEFAULT_AFTER_SIGN_IN = '/events';

/**
 * Where to go after signing in. Only a path inside this app is accepted, so a crafted link
 * cannot use the sign-in page to send someone to another site (an "open redirect").
 */
export function safeRedirectTarget(from: unknown): string {
  if (typeof from !== 'string') return DEFAULT_AFTER_SIGN_IN;
  const isAppPath = from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/\\');
  const isAuthPage = from === '/login' || from === '/register';
  return isAppPath && !isAuthPage ? from : DEFAULT_AFTER_SIGN_IN;
}
