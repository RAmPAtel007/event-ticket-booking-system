import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { vi } from 'vitest';
import { ApiProvider } from '../api/ApiProvider';
import type { AdminApi } from '../api/admin-api';
import type { AuthApi } from '../api/auth-api';
import type { BookingsApi } from '../api/bookings-api';
import type { EventsApi } from '../api/events-api';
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
  eventsApi?: Partial<EventsApi>;
  bookingsApi?: Partial<BookingsApi>;
  adminApi?: Partial<AdminApi>;
  session?: Session | null;
}

/** Renders a page inside the router and auth provider, as the real app does. */
export function renderPage(page: ReactElement, options: RenderOptions = {}) {
  const { route = '/', routeState, session = null } = options;
  const [pathname = '/', query = ''] = route.split('?');
  const search = query ? `?${query}` : '';
  const path = options.path ?? pathname;
  localStorage.clear();
  const sessionStore = createSessionStore(localStorage);
  if (session) sessionStore.save(session);
  const authApi: AuthApi = {
    login: vi.fn().mockResolvedValue(sessionFor()),
    register: vi.fn().mockResolvedValue(sessionFor()),
    ...options.authApi,
  };
  const eventsApi: EventsApi = {
    listUpcoming: vi.fn().mockResolvedValue([]),
    search: vi.fn().mockResolvedValue([]),
    book: vi.fn().mockRejectedValue(new Error('book() was not set up for this test')),
    ...options.eventsApi,
  };
  const bookingsApi: BookingsApi = {
    listMine: vi.fn().mockResolvedValue([]),
    cancel: vi.fn().mockRejectedValue(new Error('cancel() was not set up for this test')),
    ...options.bookingsApi,
  };
  const notSetUp = (name: string) => vi.fn().mockRejectedValue(new Error(`${name} was not set up`));
  const adminApi: AdminApi = {
    createEvent: notSetUp('createEvent'),
    updateEvent: notSetUp('updateEvent'),
    addSeats: notSetUp('addSeats'),
    deleteEvent: notSetUp('deleteEvent'),
    ...options.adminApi,
  };

  const utils = render(
    <AuthProvider authApi={authApi} sessionStore={sessionStore}>
      <ApiProvider apis={{ eventsApi, bookingsApi, adminApi }}>
        <MemoryRouter initialEntries={[{ pathname, search, state: routeState }]}>
          <Routes>
            <Route path={path} element={page} />
            <Route path="*" element={<CurrentPath />} />
          </Routes>
        </MemoryRouter>
      </ApiProvider>
    </AuthProvider>,
  );
  return { ...utils, authApi, eventsApi, bookingsApi, adminApi, sessionStore };
}
