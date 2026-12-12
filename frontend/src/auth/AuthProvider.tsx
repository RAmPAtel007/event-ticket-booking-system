import { type ReactNode, useCallback, useMemo, useSyncExternalStore } from 'react';
import type { AuthApi, LoginInput, RegisterInput } from '../api/auth-api';
import { AuthContext, type AuthContextValue } from './auth-context';
import type { SessionStore } from './session-store';

interface AuthProviderProps {
  authApi: AuthApi;
  sessionStore: SessionStore;
  children: ReactNode;
}

/** Makes the signed-in user available to every screen. */
export function AuthProvider({ authApi, sessionStore, children }: AuthProviderProps) {
  const session = useSyncExternalStore(sessionStore.subscribe, sessionStore.getSession);

  const login = useCallback(
    async (input: LoginInput) => sessionStore.save(await authApi.login(input)),
    [authApi, sessionStore],
  );
  const register = useCallback(
    async (input: RegisterInput) => sessionStore.save(await authApi.register(input)),
    [authApi, sessionStore],
  );
  const logout = useCallback(() => sessionStore.clear(), [sessionStore]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAuthenticated: session !== null,
      isAdmin: session?.user.role === 'admin',
      login,
      register,
      logout,
    }),
    [session, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
