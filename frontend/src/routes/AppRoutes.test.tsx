import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthApi } from '../api/auth-api';
import { AuthProvider } from '../auth/AuthProvider';
import { createSessionStore, type SessionStore } from '../auth/session-store';
import { ASHA, sessionFor } from '../test/session-fixtures';
import { AppRoutes } from './AppRoutes';

describe('AppRoutes', () => {
  let sessionStore: SessionStore;
  let authApi: AuthApi;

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
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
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

  it('answers an unknown address with a page that leads back', () => {
    renderAt('/no/such/page');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to events/i })).toHaveAttribute(
      'href',
      '/events',
    );
  });
});
