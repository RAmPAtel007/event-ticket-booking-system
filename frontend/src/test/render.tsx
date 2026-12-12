import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { vi } from 'vitest';
import type { AuthApi } from '../api/auth-api';
import type { Session } from '../api/types';
import { AuthProvider } from '../auth/AuthProvider';
import { createSessionStore } from '../auth/session-store';
import { sessionFor } from './session-fixtures';

/** Shows which page the router ended on, so tests can assert on navigation. */
function CurrentPath() {
  return <p data-testid="current-path">{useLocation().pathname}</p>;
}

export interface RenderOptions {
  /** Where the app starts, with optional router state (e.g. { from: '/bookings' }). */
  route?: string;
  routeState?: unknown;
  /** The page under test is mounted at this path. */
  path?: string;
  authApi?: Partial<AuthApi>;
  session?: Session | null;
}

/** Renders a page inside the router and auth provider, as the real app does. */
export function renderPage(page: ReactElement, options: RenderOptions = {}) {
  const { route = '/', routeState, path = route, session = null } = options;
  localStorage.clear();
  const sessionStore = createSessionStore(localStorage);
  if (session) sessionStore.save(session);
  const authApi: AuthApi = {
    login: vi.fn().mockResolvedValue(sessionFor()),
    register: vi.fn().mockResolvedValue(sessionFor()),
    ...options.authApi,
  };

  const utils = render(
    <AuthProvider authApi={authApi} sessionStore={sessionStore}>
      <MemoryRouter initialEntries={[{ pathname: route, state: routeState }]}>
        <Routes>
          <Route path={path} element={page} />
          <Route path="*" element={<CurrentPath />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
  return { ...utils, authApi, sessionStore };
}
