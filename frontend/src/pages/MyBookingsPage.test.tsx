import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http-client';
import { myBookingFixture } from '../test/booking-fixtures';
import { renderPage, type RenderOptions } from '../test/render';
import { sessionFor } from '../test/session-fixtures';
import { MyBookingsPage } from './MyBookingsPage';

function renderMine(options: RenderOptions = {}) {
  return renderPage(<MyBookingsPage />, { route: '/bookings', session: sessionFor(), ...options });
}

describe('MyBookingsPage: list', () => {
  it('says it is loading until the bookings arrive', () => {
    renderMine({ bookingsApi: { listMine: vi.fn(() => new Promise<never>(() => {})) } });

    expect(screen.getByRole('status')).toHaveTextContent('Loading your bookings…');
  });

  it('shows each booking with its event, tickets, price, total and status', async () => {
    renderMine({ bookingsApi: { listMine: vi.fn().mockResolvedValue([myBookingFixture()]) } });

    const hamlet = within(await screen.findByRole('article', { name: 'Hamlet' }));
    expect(hamlet.getByText('Prithvi Theatre, Mumbai')).toBeInTheDocument();
    expect(hamlet.getByText('2 tickets × ₹800')).toBeInTheDocument();
    expect(hamlet.getByText('₹1,600')).toBeInTheDocument();
    expect(hamlet.getByText('Confirmed')).toBeInTheDocument();
    expect(hamlet.getByRole('button', { name: 'Cancel booking' })).toBeEnabled();
  });

  it('shows a cancelled booking as cancelled, with nothing left to cancel', async () => {
    renderMine({
      bookingsApi: {
        listMine: vi.fn().mockResolvedValue([
          myBookingFixture({
            status: 'cancelled',
            cancelledAt: new Date().toISOString(),
            canCancel: false,
          }),
        ]),
      },
    });

    const hamlet = within(await screen.findByRole('article', { name: 'Hamlet' }));
    expect(hamlet.getByText('Cancelled')).toBeInTheDocument();
    expect(hamlet.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('explains why a booking for an event that has started can no longer be cancelled', async () => {
    renderMine({
      bookingsApi: {
        listMine: vi.fn().mockResolvedValue([
          myBookingFixture({
            canCancel: false,
            event: {
              ...myBookingFixture().event,
              startsAt: new Date(Date.now() - 1000).toISOString(),
            },
          }),
        ]),
      },
    });

    const hamlet = within(await screen.findByRole('article', { name: 'Hamlet' }));
    expect(
      hamlet.getByText('The event has started, so this booking can no longer be cancelled.'),
    ).toBeInTheDocument();
    expect(hamlet.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('invites a user without bookings to browse events', async () => {
    renderMine();

    expect(await screen.findByText('You have no bookings yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/events');
  });

  it('explains a failure and loads again on request', async () => {
    const listMine = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce([myBookingFixture()]);
    renderMine({ bookingsApi: { listMine } });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Hamlet' })).toBeInTheDocument();
  });
});
