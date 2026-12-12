import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ASHA, sessionFor, tokenExpiringAt } from '../test/session-fixtures';
import { createSessionStore, SESSION_STORAGE_KEY } from './session-store';

describe('createSessionStore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts signed out when nothing is saved', () => {
    expect(createSessionStore(localStorage).getSession()).toBeNull();
  });

  it('saves a session so a reload restores it', () => {
    const session = sessionFor();

    createSessionStore(localStorage).save(session);

    expect(createSessionStore(localStorage).getSession()).toEqual(session);
  });

  it('forgets the session on clear', () => {
    const store = createSessionStore(localStorage);
    store.save(sessionFor());

    store.clear();

    expect(store.getSession()).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it.each([
    ['text that is not JSON', 'not json'],
    ['a session without a token', JSON.stringify({ user: ASHA })],
    ['an unknown role', JSON.stringify({ ...sessionFor(), user: { ...ASHA, role: 'root' } })],
    ['a token that is not a JWT', JSON.stringify({ user: ASHA, token: 'nonsense' })],
  ])('ignores and removes %s saved in storage', (_label, saved) => {
    localStorage.setItem(SESSION_STORAGE_KEY, saved);

    expect(createSessionStore(localStorage).getSession()).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('ignores a saved session whose token has expired', () => {
    const expired = { user: ASHA, token: tokenExpiringAt(new Date(Date.now() - 1000)) };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(expired));

    expect(createSessionStore(localStorage).getSession()).toBeNull();
  });

  it('tells subscribers about every change, until they unsubscribe', () => {
    const store = createSessionStore(localStorage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.save(sessionFor());
    store.clear();
    unsubscribe();
    store.save(sessionFor());

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('follows sign-in and sign-out made in another tab', () => {
    const store = createSessionStore(localStorage);
    const session = sessionFor();

    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_STORAGE_KEY }));
    expect(store.getSession()).toEqual(session);

    localStorage.removeItem(SESSION_STORAGE_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_STORAGE_KEY }));
    expect(store.getSession()).toBeNull();
  });
});
