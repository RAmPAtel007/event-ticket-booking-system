import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthApi } from '../api/auth-api';
import { ApiError } from '../api/http-client';
import { ADMIN, ASHA, sessionFor } from '../test/session-fixtures';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './useAuth';
import { createSessionStore, type SessionStore } from './session-store';

function fakeAuthApi(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    login: vi.fn().mockResolvedValue(sessionFor(ASHA)),
    register: vi.fn().mockResolvedValue(sessionFor(ASHA)),
    ...overrides,
  };
}

/** Shows what the context says, so tests read like a user would. */
function WhoAmI() {
  const auth = useAuth();
  return (
    <p>
      {auth.user ? `Signed in as ${auth.user.name}` : 'Signed out'}
      {auth.isAdmin ? ' (admin)' : ''}
    </p>
  );
}

describe('AuthProvider', () => {
  let sessionStore: SessionStore;

  beforeEach(() => {
    localStorage.clear();
    sessionStore = createSessionStore(localStorage);
  });

  function renderAuth(authApi: AuthApi = fakeAuthApi(), children: ReactNode = <WhoAmI />) {
    return render(
      <AuthProvider authApi={authApi} sessionStore={sessionStore}>
        {children}
      </AuthProvider>,
    );
  }

  function wrapperWith(authApi: AuthApi) {
    return ({ children }: { children: ReactNode }) => (
      <AuthProvider authApi={authApi} sessionStore={sessionStore}>
        {children}
      </AuthProvider>
    );
  }

  it('starts signed out', () => {
    renderAuth();

    expect(screen.getByText('Signed out')).toBeInTheDocument();
  });

  it('restores a saved session', () => {
    sessionStore.save(sessionFor(ADMIN));

    renderAuth();

    expect(screen.getByText('Signed in as Site Admin (admin)')).toBeInTheDocument();
  });

  it('signs in through the API and remembers the session', async () => {
    const authApi = fakeAuthApi();
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperWith(authApi) });

    await act(() => result.current.login({ email: 'asha@example.com', password: 'pw' }));

    expect(authApi.login).toHaveBeenCalledWith({ email: 'asha@example.com', password: 'pw' });
    expect(result.current.user).toEqual(ASHA);
    expect(result.current.isAuthenticated).toBe(true);
    expect(sessionStore.getSession()?.user).toEqual(ASHA);
  });

  it('registers through the API and signs the new user in', async () => {
    const authApi = fakeAuthApi();
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperWith(authApi) });
    const input = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse' };

    await act(() => result.current.register(input));

    expect(authApi.register).toHaveBeenCalledWith(input);
    expect(result.current.user).toEqual(ASHA);
  });

  it('stays signed out and passes the error on when sign-in fails', async () => {
    const failure = new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    const authApi = fakeAuthApi({ login: vi.fn().mockRejectedValue(failure) });
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperWith(authApi) });

    await expect(
      act(() => result.current.login({ email: 'asha@example.com', password: 'nope' })),
    ).rejects.toBe(failure);
    expect(result.current.user).toBeNull();
  });

  it('signs out', async () => {
    sessionStore.save(sessionFor());
    renderAuth(
      fakeAuthApi(),
      <>
        <WhoAmI />
        <SignOutButton />
      </>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(screen.getByText('Signed out')).toBeInTheDocument();
    expect(sessionStore.getSession()).toBeNull();
  });

  it('shows signed out as soon as the session is cleared elsewhere, e.g. after a 401', async () => {
    sessionStore.save(sessionFor());
    renderAuth();

    act(() => sessionStore.clear());

    await waitFor(() => expect(screen.getByText('Signed out')).toBeInTheDocument());
  });

  it('explains the mistake when useAuth is used outside AuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useAuth())).toThrow(/inside <AuthProvider>/);
  });
});

function SignOutButton() {
  const { logout } = useAuth();
  return (
    <button type="button" onClick={logout}>
      Sign out
    </button>
  );
}
