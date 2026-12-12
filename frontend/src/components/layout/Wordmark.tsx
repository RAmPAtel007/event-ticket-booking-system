import { Link } from 'react-router';

/** The app's name, set in the display face with a lime dot as its mark. */
export function Wordmark() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2 font-display text-xl font-semibold text-brand"
    >
      <span className="size-3 rounded-full bg-lime ring-2 ring-brand" aria-hidden="true" />
      Event Tickets
    </Link>
  );
}
