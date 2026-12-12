import type { ReactNode } from 'react';
import { Wordmark } from './Wordmark';

const STEPS = [
  ['01', 'Find an event', 'Browse what is coming up and search by name, venue, date or price.'],
  ['02', 'Book your seats', 'Choose how many tickets you need; the price is fixed when you book.'],
  ['03', 'Stay in control', 'See all your bookings and cancel any time before the event starts.'],
] as const;

/** Two-column frame for the sign-in and register pages; one column on small screens. */
export function AuthLayout({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-mint p-12 lg:flex">
        <Wordmark />
        <div className="max-w-md">
          <p className="font-display text-4xl leading-tight font-semibold text-brand">
            Great evenings start with a seat that is really yours.
          </p>
          <ol className="mt-10 space-y-6">
            {STEPS.map(([number, heading, text]) => (
              <li key={number} className="flex gap-4">
                <span className="font-display text-lg font-semibold text-brand" aria-hidden="true">
                  {number}
                </span>
                <div>
                  <p className="font-medium text-ink">{heading}</p>
                  <p className="text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-sm text-muted">
          Seats are held the moment you book. No overselling, ever.
        </p>
      </aside>

      <main className="flex flex-col px-6 py-10 sm:px-12">
        <div className="lg:hidden">
          <Wordmark />
        </div>
        <div className="m-auto w-full max-w-md py-10">
          <h1 className="text-4xl">{title}</h1>
          <p className="mt-2 text-muted">{intro}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
