import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http-client';
import type { Booking } from '../api/types';
import { myBookingFixture } from '../test/booking-fixtures';
import { renderPage } from '../test/render';
import { sessionFor } from '../test/session-fixtures';
import { MyBookingsPage } from './MyBookingsPage';

const CANCELLED = myBookingFixture({
  status: 'cancelled',
  cancelledAt: new Date().toISOString(),
  canCancel: false,
});

function renderWith(cancel = vi.fn().mockResolvedValue(CANCELLED as Booking)) {
  const listMine = vi.fn().mockResolvedValue([myBookingFixture()]);
  renderPage(<MyBookingsPage />, {
    route: '/bookings',
    session: sessionFor(),
    bookingsApi: { listMine, cancel },
  });
  return { listMine, cancel };
}

async function hamlet() {
  return within(await screen.findByRole('article', { name: 'Hamlet' }));
}

describe('MyBookingsPage: cancelling', () => {
  it('asks for confirmation first, sending nothing yet, and offers the safe choice', async () => {
    const { cancel } = renderWith();
    const item = await hamlet();

    await userEvent.click(item.getByRole('button', { name: 'Cancel booking' }));

    expect(
      item.getByText(
        'Cancel 2 tickets for Hamlet? Your seats go back on sale. This cannot be undone.',
      ),
    ).toBeInTheDocument();
    expect(item.getByRole('button', { name: 'Keep booking' })).toHaveFocus();
    expect(cancel).not.toHaveBeenCalled();
  });

  it('keeps the booking when the user changes their mind', async () => {
    const { cancel } = renderWith();
    const item = await hamlet();
    const user = userEvent.setup();

    await user.click(item.getByRole('button', { name: 'Cancel booking' }));
    await user.click(item.getByRole('button', { name: 'Keep booking' }));

    expect(item.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
    expect(cancel).not.toHaveBeenCalled();
  });

  it('cancels on confirmation, says so on the booking and shows it as cancelled', async () => {
    const { cancel, listMine } = renderWith();
    // The first load already ran on render; this answers the refresh after cancelling.
    listMine.mockResolvedValueOnce([CANCELLED]);
    const item = await hamlet();
    const user = userEvent.setup();

    await user.click(item.getByRole('button', { name: 'Cancel booking' }));
    await user.click(item.getByRole('button', { name: 'Yes, cancel booking' }));

    expect(cancel).toHaveBeenCalledWith('b-hamlet');
    const refreshed = await hamlet();
    expect(await refreshed.findByText('Cancelled')).toBeInTheDocument();
    expect(refreshed.getByRole('status')).toHaveTextContent(
      'Booking cancelled. Your 2 seats have been released.',
    );
  });

  it('disables the confirmation while cancelling, so it cannot be sent twice', async () => {
    const { cancel } = renderWith(vi.fn(() => new Promise<never>(() => {})));
    const item = await hamlet();
    const user = userEvent.setup();

    await user.click(item.getByRole('button', { name: 'Cancel booking' }));
    await user.click(item.getByRole('button', { name: 'Yes, cancel booking' }));

    expect(item.getByRole('button', { name: 'Cancelling…' })).toBeDisabled();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("shows the server's reason when it refuses, and refreshes the list", async () => {
    const { listMine } = renderWith(
      vi
        .fn()
        .mockRejectedValue(
          new ApiError(
            422,
            'EVENT_ALREADY_STARTED',
            'This event has already started, so its bookings can no longer change.',
          ),
        ),
    );
    const item = await hamlet();
    const user = userEvent.setup();

    await user.click(item.getByRole('button', { name: 'Cancel booking' }));
    await user.click(item.getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await item.findByRole('alert')).toHaveTextContent('This event has already started');
    expect(listMine).toHaveBeenCalledTimes(2);
  });
});
