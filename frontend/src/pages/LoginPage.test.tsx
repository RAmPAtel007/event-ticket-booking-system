import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http-client';
import { renderPage } from '../test/render';
import { LoginPage } from './LoginPage';

function renderLogin(options: Parameters<typeof renderPage>[1] = {}) {
  return renderPage(<LoginPage />, { route: '/login', ...options });
}

async function signIn(email: string, password: string) {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText('Email'), email);
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('LoginPage', () => {
  it('shows a sign-in form with a link to create an account', () => {
    renderLogin();

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute(
      'href',
      '/register',
    );
  });

  it('asks for the missing details without calling the API', async () => {
    const { authApi } = renderLogin();

    await signIn('', '');

    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('rejects an email address that cannot be valid', async () => {
    const { authApi } = renderLogin();

    await signIn('asha@', 'correct horse');

    expect(
      screen.getByText('Enter a valid email address, like name@example.com.'),
    ).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('signs in and opens the events page', async () => {
    const { authApi } = renderLogin();

    await signIn('  asha@example.com ', 'correct horse');

    expect(authApi.login).toHaveBeenCalledWith({
      email: 'asha@example.com',
      password: 'correct horse',
    });
    expect(await screen.findByTestId('current-path')).toHaveTextContent('/events');
  });

  it('returns to the page that asked the user to sign in', async () => {
    renderLogin({ routeState: { from: '/bookings' } });

    await signIn('asha@example.com', 'correct horse');

    expect(await screen.findByTestId('current-path')).toHaveTextContent('/bookings');
  });

  it('never redirects to another site after sign-in', async () => {
    renderLogin({ routeState: { from: 'https://evil.example/phish' } });

    await signIn('asha@example.com', 'correct horse');

    expect(await screen.findByTestId('current-path')).toHaveTextContent('/events');
  });

  it("shows the server's message when the credentials are wrong", async () => {
    renderLogin({
      authApi: {
        login: vi
          .fn()
          .mockRejectedValue(
            new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.'),
          ),
      },
    });

    await signIn('asha@example.com', 'wrong horse');

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com');
  });

  it('disables the button while signing in, so the form cannot be sent twice', async () => {
    let finish: () => void = () => {};
    const login = vi.fn(
      () =>
        new Promise<never>((_resolve, reject) => {
          finish = () => reject(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'));
        }),
    );
    renderLogin({ authApi: { login } });

    await signIn('asha@example.com', 'correct horse');

    expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
    finish();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('sends a user who is already signed in straight to the events page', async () => {
    const { sessionFor } = await import('../test/session-fixtures');
    renderLogin({ session: sessionFor() });

    expect(await screen.findByTestId('current-path')).toHaveTextContent('/events');
  });
});
