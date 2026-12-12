import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-mint px-6 text-center">
      <p className="font-display text-7xl font-semibold text-brand" aria-hidden="true">
        404
      </p>
      <h1 className="mt-4 text-3xl">Page not found</h1>
      <p className="mt-2 text-muted">The page you were looking for does not exist.</p>
      <Link
        to="/events"
        className="mt-8 inline-flex h-12 items-center rounded-full bg-brand px-8 font-medium text-white hover:bg-brand-hover"
      >
        Back to events
      </Link>
    </main>
  );
}
