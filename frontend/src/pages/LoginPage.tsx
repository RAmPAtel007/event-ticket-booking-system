import { type FormEvent, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, Navigate, useLocation } from 'react-router';
import { errorMessage } from '../api/error-message';
import { useAuth } from '../auth/useAuth';
import {
  collectErrors,
  safeRedirectTarget,
  validateEmail,
  validateSignInPassword,
} from '../auth/validation';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { focusFirstInvalidField } from '../components/ui/focus';
import { TextField } from '../components/ui/TextField';

type Field = 'email' | 'password';

/** The page that sent the user here to sign in, if any (set by the route guard). */
function requestedPage(state: unknown): unknown {
  return typeof state === 'object' && state !== null && 'from' in state ? state.from : undefined;
}

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Covers both a user who is already signed in and the moment sign-in succeeds.
  if (isAuthenticated) {
    return <Navigate to={safeRedirectTarget(requestedPage(location.state))} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const trimmedEmail = email.trim();
    const found = collectErrors<Field>({
      email: validateEmail(trimmedEmail),
      password: validateSignInPassword(password),
    });
    flushSync(() => {
      setErrors(found);
      setFormError(undefined);
    });
    if (Object.keys(found).length > 0) {
      focusFirstInvalidField(form);
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
    } catch (error) {
      setFormError(errorMessage(error));
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Sign in" intro="Welcome back. Sign in to book and manage your tickets.">
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
        />
        <TextField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />
        <Button type="submit" isLoading={isSubmitting} loadingText="Signing in…" className="mt-2">
          Sign in
        </Button>
      </form>
      <p className="mt-8 text-muted">
        New here?{' '}
        <Link to="/register" className="font-medium text-brand underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
