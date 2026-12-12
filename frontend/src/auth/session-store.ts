import type { Session, UserRole } from '../api/types';

export const SESSION_STORAGE_KEY = 'event-booking.session';

const ROLES: readonly UserRole[] = ['user', 'admin'];

/**
 * The one place the signed-in session lives. The auth context renders from it and the API
 * client reads the token from it, so clearing it (sign-out, an expired token) updates both.
 *
 * Kept in localStorage so a reload stays signed in. That is readable by any script on the
 * page, so the app never renders untrusted HTML; the token also expires, and the server
 * checks it on every request.
 */
export interface SessionStore {
  getSession(): Session | null;
  save(session: Session): void;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

/** The token's expiry time, or undefined if it is not a readable JWT. Not a security check. */
function expiryOf(token: string): number | undefined {
  const payload = token.split('.')[1];
  if (!payload) return undefined;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp: unknown = JSON.parse(json).exp;
    return typeof exp === 'number' ? exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false;
  const { user, token } = value as Partial<Session>;
  return (
    typeof token === 'string' &&
    typeof user === 'object' &&
    user !== null &&
    typeof user.id === 'string' &&
    typeof user.name === 'string' &&
    typeof user.email === 'string' &&
    ROLES.includes(user.role)
  );
}

/** A usable session, or null for anything missing, malformed or expired. */
function parseSession(raw: string | null, now: number): Session | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isSession(value)) return null;
    const expiresAt = expiryOf(value.token);
    return expiresAt !== undefined && expiresAt > now ? value : null;
  } catch {
    return null;
  }
}

export function createSessionStore(
  storage: Storage,
  now: () => number = () => Date.now(),
): SessionStore {
  const listeners = new Set<() => void>();

  function readStored(): Session | null {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    const session = parseSession(raw, now());
    if (raw !== null && session === null) storage.removeItem(SESSION_STORAGE_KEY);
    return session;
  }

  let current = readStored();

  function update(next: Session | null): void {
    current = next;
    listeners.forEach((listener) => listener());
  }

  // Another tab signed in or out: follow it, so all tabs agree.
  window.addEventListener('storage', (event) => {
    if (event.key === SESSION_STORAGE_KEY || event.key === null) update(readStored());
  });

  return {
    getSession: () => current,
    save(session) {
      storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      update(session);
    },
    clear() {
      storage.removeItem(SESSION_STORAGE_KEY);
      update(null);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
