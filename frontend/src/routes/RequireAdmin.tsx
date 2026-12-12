import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';

/**
 * Shows its page only to admins (inside RequireAuth, so the user is signed in). This is
 * navigation only: the API refuses admin requests from anyone else regardless.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  if (isAdmin) return children;

  return (
    <section className="rounded-3xl bg-sand p-10 text-center">
      <h1 className="text-3xl">Admins only</h1>
      <p className="mt-2 text-muted">This page is for administrators.</p>
      <Link
        to="/events"
        className="mt-6 inline-flex h-12 items-center rounded-full bg-brand px-8 font-medium text-white hover:bg-brand-hover"
      >
        Back to events
      </Link>
    </section>
  );
}
