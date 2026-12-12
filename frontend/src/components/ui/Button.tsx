import type { ComponentPropsWithRef } from 'react';

type Variant = 'primary' | 'secondary' | 'danger';

/** Accepts a ref (React 19 passes it as a prop), e.g. to move focus to the button. */
interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: Variant;
  /** While true the button is disabled and shows loadingText, so it cannot be pressed twice. */
  isLoading?: boolean;
  loadingText?: string;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-hover',
  secondary: 'border border-ink bg-white text-ink hover:bg-sand',
  danger: 'border border-danger bg-white text-danger hover:bg-danger-soft',
};

/** Pill-shaped button in the site's style. */
export function Button({
  variant = 'primary',
  isLoading = false,
  loadingText,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`inline-flex h-12 items-center justify-center rounded-full px-8 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {isLoading && loadingText ? loadingText : children}
    </button>
  );
}
