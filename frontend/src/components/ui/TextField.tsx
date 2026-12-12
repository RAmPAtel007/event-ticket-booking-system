import { type InputHTMLAttributes, useId } from 'react';

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  /** Help shown under the field, e.g. a rule the value must follow. */
  hint?: string;
  error?: string;
}

/**
 * A labelled input whose hint and error are linked to it (aria-describedby), so screen
 * readers announce them, and which is marked aria-invalid while it has an error.
 */
export function TextField({ label, hint, error, className = '', ...inputProps }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ');

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        // Focus shows as a ring in the field's own colour, so an invalid field stays red
        // while the user fixes it and still has a clear focus indicator.
        className={`h-12 rounded-xl border bg-white px-4 text-ink transition-colors placeholder:text-muted focus:ring-4 focus:outline-none ${
          error
            ? 'border-danger focus:ring-danger/20'
            : 'border-line focus:border-brand focus:ring-brand/15'
        }`}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
