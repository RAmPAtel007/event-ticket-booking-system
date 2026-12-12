import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http-client';
import { renderPage } from '../test/render';
import { RegisterPage } from './RegisterPage';

function renderRegister(options: Parameters<typeof renderPage>[1] = {}) {
  return renderPage(<RegisterPage />, { route: '/register', ...options });
}

async function fillAndSubmit({ name = '', email = '', password = '' }) {
  const user = userEvent.setup();
  if (name) await user.type(screen.getByLabelText('Full name'), name);
  if (email) await user.type(screen.getByLabelText('Email'), email);
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

const VALID = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse' };

describe('RegisterPage', () => {
  it('shows the form, the password rule and a link to sign in', () => {
    renderRegister();

    expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(/at least 8 characters/i);
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  });

  it('checks every field before calling the API', async () => {
    const { authApi } = renderRegister();

    await fillAndSubmit({ name: '   ', email: 'nope', password: 'short' });

    expect(screen.getByText('Enter your name.')).toBeInTheDocument();
    expect(
      screen.getByText('Enter a valid email address, like name@example.com.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('refuses a password longer than the server accepts', async () => {
    const { authApi } = renderRegister();

    await fillAndSubmit({ ...VALID, password: 'p'.repeat(129) });

    expect(screen.getByText('Use at most 128 characters.')).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('creates the account, signs in and opens the events page', async () => {
    const { authApi } = renderRegister();

    await fillAndSubmit({
      name: ' Asha Rao ',
      email: 'asha@example.com',
      password: 'correct horse',
    });

    expect(authApi.register).toHaveBeenCalledWith({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'correct horse',
    });
    expect(await screen.findByTestId('current-path')).toHaveTextContent('/events');
  });

  it('shows a taken email next to the email field, with a way to sign in', async () => {
    renderRegister({
      authApi: {
        register: vi
          .fn()
          .mockRejectedValue(
            new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.'),
          ),
      },
    });

    await fillAndSubmit(VALID);

    const email = screen.getByLabelText('Email');
    expect(
      await screen.findByText('An account with this email already exists.'),
    ).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription(/already exists/);
  });

  it.each([
    ['WEAK_PASSWORD', 'Password', 'Password must be between 8 and 128 characters.'],
    ['INVALID_EMAIL', 'Email', 'Please enter a valid email address.'],
    ['INVALID_USER_NAME', 'Full name', 'Name must be between 1 and 100 characters.'],
  ])('puts the server rule %s on the %s field', async (code, label, message) => {
    renderRegister({
      authApi: { register: vi.fn().mockRejectedValue(new ApiError(400, code, message)) },
    });

    await fillAndSubmit(VALID);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows any other failure above the form', async () => {
    renderRegister({
      authApi: {
        register: vi
          .fn()
          .mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.')),
      },
    });

    await fillAndSubmit(VALID);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
  });
});
