import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiProvider } from '../api/ApiProvider';
import type { AdminApi } from '../api/admin-api';
import type { AuthApi } from '../api/auth-api';
import type { BookingsApi } from '../api/bookings-api';
import type { EventsApi } from '../api/events-api';
import { AuthProvider } from '../auth/AuthProvider';
import { createSessionStore, type SessionStore } from '../auth/session-store';
import { ADMIN, ASHA, sessionFor } from '../test/session-fixtures';
import { AppRoutes } from './AppRoutes';

describe('AppRoutes', () => {
  let sessionStore: SessionStore;
  let authApi: AuthApi;
  const eventsApi: EventsApi = {
    listUpcoming: vi.fn().mockResolvedValue([]),
    search: vi.fn().mockResolvedValue([]),
    book: vi.fn(),
  };
  const bookingsApi: BookingsApi = { listMine: vi.fn().mockResolvedValue([]), cancel: vi.fn() };
  const adminApi: AdminApi = {
    createEvent: vi.fn(),
    updateEvent: vi.fn(),
    addSeats: vi.fn(),
    deleteEvent: vi.fn(),
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStore = createSessionStore(localStorage);
    authApi = {
      login: vi.fn().mockResolvedValue(sessionFor(ASHA)),
      register: vi.fn().mockResolvedValue(sessionFor(ASHA)),
    };
  });

  function renderAt(path: string) {
    return render(
      <AuthProvider authApi={authApi} sessionStore={sessionStore}>
        <ApiProvider apis={{ eventsApi, bookingsApi, adminApi }}>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </ApiProvider>
      </AuthProvider>,
    );
  }

  it('sends a signed-out visitor from a protected page to sign in', () => {
    renderAt('/events');

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('brings the visitor back to the page they wanted after signing in', async () => {
    const user = userEvent.setup();
    renderAt('/events');

    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
  });

  it('opens the events page from the home page when signed in', () => {
    sessionStore.save(sessionFor(ASHA));

    renderAt('/');

    expect(screen.getByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
  });

  it("shows the signed-in user's name and lets them sign out", async () => {
    sessionStore.save(sessionFor(ASHA));
    renderAt('/events');

    expect(screen.getByText('Asha Rao')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(sessionStore.getSession()).toBeNull();
  });

  it('opens My bookings from the header', async () => {
    sessionStore.save(sessionFor(ASHA));
    renderAt('/events');

    await userEvent.click(screen.getByRole('link', { name: 'My bookings' }));

    expect(screen.getByRole('heading', { name: 'My bookings' })).toBeInTheDocument();
  });

  it('asks a signed-out visitor to sign in before showing bookings', () => {
    renderAt('/bookings');

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows admins a "Manage events" link that opens the admin page', async () => {
    sessionStore.save(sessionFor(ADMIN));
    renderAt('/events');

    await userEvent.click(screen.getByRole('link', { name: 'Manage events' }));

    expect(screen.getByRole('heading', { name: 'Manage events' })).toBeInTheDocument();
  });

  it('does not offer the admin page to an ordinary user', () => {
    sessionStore.save(sessionFor(ASHA));
    renderAt('/events');

    expect(screen.queryByRole('link', { name: 'Manage events' })).not.toBeInTheDocument();
  });

  it('tells an ordinary user who opens the admin address that it is for admins only', () => {
    sessionStore.save(sessionFor(ASHA));
    renderAt('/admin/events');

    expect(screen.getByRole('heading', { name: 'Admins only' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument();
  });

  it('asks a signed-out visitor to sign in before the admin page', () => {
    renderAt('/admin/events');

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('answers an unknown address with a page that leads back', () => {
    renderAt('/no/such/page');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to events/i })).toHaveAttribute(
      'href',
      '/events',
    );
  });
});
