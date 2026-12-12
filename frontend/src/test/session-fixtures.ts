import type { Session, User } from '../api/types';

function base64Url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/** A JWT-shaped token expiring at the given time. The signature is fake: only the server checks it. */
export function tokenExpiringAt(expiresAt: Date, role: User['role'] = 'user'): string {
  const payload = { sub: 'u1', role, exp: Math.floor(expiresAt.getTime() / 1000) };
  return `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(payload)}.signature`;
}

export const ASHA: User = { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'user' };
export const ADMIN: User = {
  id: 'a1',
  name: 'Site Admin',
  email: 'admin@example.com',
  role: 'admin',
};

/** A session valid for an hour from now. */
export function sessionFor(user: User = ASHA): Session {
  return { user, token: tokenExpiringAt(new Date(Date.now() + 60 * 60 * 1000), user.role) };
}
