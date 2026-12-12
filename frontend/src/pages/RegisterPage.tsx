import { type FormEvent, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, Navigate } from 'react-router';
import { errorMessage } from '../api/error-message';
import { ApiError } from '../api/http-client';
import { useAuth } from '../auth/useAuth';
import {
  collectErrors,
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateName,
  validateNewPassword,
} from '../auth/validation';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { focusFirstInvalidField } from '../components/ui/focus';
import { TextField } from '../components/ui/TextField';

type Field = 'name' | 'email' | 'password';

/** Server rules that concern one field are shown on that field, not above the form. */
const FIELD_FOR_ERROR_CODE: Record<string, Field> = {
  INVALID_USER_NAME: 'name',
  INVALID_EMAIL: 'email',
  EMAIL_TAKEN: 'email',
  WEAK_PASSWORD: 'password',
};

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to="/events" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = { name: name.trim(), email: email.trim(), password };
    const found = collectErrors<Field>({
      name: validateName(input.name),
      email: validateEmail(input.email),
      password: validateNewPassword(input.password),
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
      await register(input);
    } catch (error) {
      const field = error instanceof ApiError ? FIELD_FOR_ERROR_CODE[error.code] : undefined;
      flushSync(() => {
        if (field) setErrors({ [field]: errorMessage(error) });
        else setFormError(errorMessage(error));
        setIsSubmitting(false);
      });
      if (field) focusFirstInvalidField(form);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      intro="It takes a minute. Then you can book seats for any upcoming event."
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label="Full name"
          name="name"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
        />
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
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD_LENGTH} characters. A short phrase is easy to remember.`}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />
        <Button
          type="submit"
          isLoading={isSubmitting}
          loadingText="Creating account…"
          className="mt-2"
        >
          Create account
        </Button>
      </form>
      <p className="mt-8 text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
